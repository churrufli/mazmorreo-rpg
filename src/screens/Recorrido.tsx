import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG, ImgKey } from '../assets';
import { C, TYPE } from '../theme';
import { Bg, Btn, Panel, T, heading } from '../ui/kit';
import { FadeIn } from '../ui/Overlays';
import { fxOn } from '../ui/movimiento';
import { finDelJuego, recorrido } from '../engine/isla';
import type { Game } from '../engine/game';

/** Fundido entre dos ilustraciones y pausa entre párrafos. */
const FUNDIDO = 1400, PARRAFO = 1500;
/** Tiempo de lectura antes de pasar sola: lo que tarda en salir el texto más unos 55 ms por letra (mínimo 6 s). */
const lectura = (texto: string) => Math.max(6000, texto.length * 55);

/**
 * Final del juego, aparte del de la isla (el autor 2026-12-22): los caminos recorridos, una pantalla por aventura
 * con su ilustración. Las imágenes se funden y el texto sale por párrafos; pasa sola tras dar tiempo a leer, y al
 * tocar se adelanta. Termina en «Fin» con el apoyo en Ko-fi.
 */
export function Recorrido({ game, finalImg, onKofi, onExit, exitLabel }: { game: Game; finalImg: ImgKey; onKofi: () => void; onExit: () => void; exitLabel: string }) {
  const ins = useSafeAreaInsets();
  const etapas = useMemo(() => recorrido(game), [game]);
  const total = etapas.length + 1;
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState<ImgKey | undefined>();
  const [vistos, setVistos] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const e = etapas[i];
  const img = (e ? e.img : finalImg) as ImgKey;
  const parrafos = e ? [...e.lines, ...(e.marcas ?? [])] : [];

  const ir = (n: number) => {
    if (n >= total) return;
    const next = (n < etapas.length ? etapas[n].img : finalImg) as ImgKey;
    if (next !== img) {
      setPrev(img);
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: fxOn() ? FUNDIDO : 0, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(() => setPrev(undefined));
    }
    setVistos(0);
    setI(n);
  };
  // Los párrafos salen uno tras otro; cuando están todos, pasa sola tras el tiempo de lectura.
  useEffect(() => {
    if (!e) return;
    if (vistos < parrafos.length) {
      const t = setTimeout(() => setVistos(v => v + 1), vistos ? PARRAFO : FUNDIDO / 2);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => ir(i + 1), lectura(parrafos.join(' ')));
    return () => clearTimeout(t);
  }, [i, vistos]); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = () => (vistos < parrafos.length ? setVistos(parrafos.length) : ir(i + 1));

  return (
    <View style={StyleSheet.absoluteFill}>
      {prev ? <View style={StyleSheet.absoluteFill}><Bg src={IMG[prev]} dim={0.1} wash entera /></View> : null}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <Bg src={IMG[img]} dim={e ? 0.1 : 0.55} wash entera>
          {e ? (
            <Pressable style={{ flex: 1, justifyContent: 'flex-end' }} onPress={tap} accessibilityRole="button" accessibilityLabel="Seguir">
              <View style={[st.text, { paddingBottom: ins.bottom + 18 }]}>
                {/* Sombra en degradado detrás del texto, sin borde visible sobre la ilustración. */}
                <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
                  <Defs><LinearGradient id="recSombra" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity={0} /><Stop offset="0.3" stopColor="#000" stopOpacity={0.6} /><Stop offset="1" stopColor="#000" stopOpacity={0.75} /></LinearGradient></Defs>
                  <Rect width="100%" height="100%" fill="url(#recSombra)" />
                </Svg>
                <FadeIn key={`t${i}`} from={6} duration={700}>
                  <Text {...heading(2)} style={st.title}>{e.title}</Text>
                </FadeIn>
                {parrafos.slice(0, vistos).map((p, k) => (
                  <FadeIn key={`${i}:${k}`} from={6} duration={900}>
                    <Text style={[st.p, k >= e.lines.length && st.marca]}>{p}</Text>
                  </FadeIn>
                ))}
                <Text style={st.hint}>Toca para seguir</Text>
              </View>
            </Pressable>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center', padding: 16, paddingTop: ins.top + 16, paddingBottom: ins.bottom + 16 }}>
              <FadeIn duration={900}>
                <Text {...heading(1)} style={st.fin}>Fin</Text>
                {finDelJuego().map((l, k) => <Text key={k} style={[st.kicker, k === 0 && st.marca]}>{l}</Text>)}
                <Panel style={{ marginTop: 16 }}>
                  <T>Mazmorreo es y será siempre gratis, sin anuncios ni compras. Si te ha gustado y quieres apoyar el tiempo que lleva hacerlo y seguir mejorándolo, puedes invitar a un café en Ko-fi. Es totalmente voluntario.</T>
                  <Btn primary label="Apoyar en Ko-fi" sub="ko-fi.com/hernifreak" onPress={onKofi} style={{ marginTop: 10 }} />
                  <Btn label={exitLabel} onPress={onExit} />
                </Panel>
              </FadeIn>
            </View>
          )}
        </Bg>
      </Animated.View>
      {/* Por dónde va el recorrido. */}
      <View style={[st.dots, { top: ins.top + 10 }]} pointerEvents="none">
        {Array.from({ length: total }, (_, k) => <View key={k} style={[st.dot, k === i && st.dotOn]} />)}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  text: { paddingHorizontal: 18, paddingTop: 56 },
  title: { ...TYPE.modalTitle, color: C.goldHi, marginBottom: 8, textShadowColor: '#000', textShadowRadius: 4 },
  p: { ...TYPE.narrative, color: C.text, marginBottom: 8, textShadowColor: '#000', textShadowRadius: 3 },
  marca: { ...TYPE.narrativeItalic },
  hint: { ...TYPE.hint, color: C.textDim, textAlign: 'center', marginTop: 4 },
  fin: { ...TYPE.ending, color: C.goldHi, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 6 },
  kicker: { ...TYPE.narrative, color: C.text, textAlign: 'center', marginTop: 8, textShadowColor: '#000', textShadowRadius: 4 },
  dots: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { backgroundColor: C.goldHi },
});
