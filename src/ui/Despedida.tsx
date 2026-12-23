import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG } from '../assets';
import { C, TYPE } from '../theme';
import { Bg, Panel } from './kit';
import { FadeIn } from './Overlays';
import { fxOn } from './movimiento';
import type { Ev } from '../engine/dungeon';

/** Lo que tarda la ilustración en apagarse a blanco y negro. */
const APAGAR = 7000;

/**
 * Un compañero cae para siempre (el autor 2026-12-23): su ilustración a pantalla completa, lo que pasa contado abajo,
 * sus últimas palabras letra a letra mientras la imagen se apaga a blanco y negro, y al final su nombre.
 */
export function Despedida({ ev, onDone }: { ev: Extract<Ev, { kind: 'farewell' }>; onDone: () => void }) {
  const ins = useSafeAreaInsets();
  // 0: lo que pasa; 1: sus últimas palabras; 2: ha muerto.
  const [paso, setPaso] = useState(0);
  const [n, setN] = useState(0);
  const gris = useRef(new Animated.Value(0)).current;
  const first = ev.name.replace(/^(Hermano|Hermana|Dama|Maese) /, '').split(' ')[0];
  const texto = paso === 0 ? ev.pasa : paso === 1 ? `«${ev.words}»` : '';

  useEffect(() => {
    setN(0);
    if (!texto) return;
    const t = setInterval(() => setN(x => (x >= texto.length ? x : x + 1)), paso === 1 ? 45 : 22);
    return () => clearInterval(t);
  }, [paso, texto]);
  // Al empezar a hablar, el color se va.
  useEffect(() => {
    if (paso !== 1) return;
    Animated.timing(gris, { toValue: 1, duration: fxOn() ? APAGAR : 0, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
  }, [paso]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = () => {
    if (n < texto.length) { setN(texto.length); return; }
    if (paso < 2) { if (paso === 1) gris.setValue(1); setPaso(paso + 1); return; }
    onDone();
  };

  return (
    <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]} onPress={tap} accessibilityRole="button" accessibilityLabel="Seguir">
      <FadeIn from={0} duration={900} style={{ flex: 1 }}>
        <Bg src={IMG[ev.img]} dim={0.12} wash entera />
        {/* La misma ilustración en blanco y negro y algo más oscura, que va tapando a la de color. */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: gris }]}>
          <View style={[StyleSheet.absoluteFill, { filter: 'grayscale(1)' }]}>
            <Bg src={IMG[ev.img]} dim={0.3} wash entera />
          </View>
        </Animated.View>
        <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', padding: 12, paddingBottom: ins.bottom + 28 }]}>
          {paso < 2 ? (
            <Panel style={st.dlg}>
              {paso === 1 ? <Text style={[st.speaker, TYPE.modalTitle]}>{ev.name}</Text> : null}
              <Text style={[st.text, paso === 0 && TYPE.narrativeItalic]}>{texto.slice(0, n)}<Text style={st.unwritten}>{texto.slice(n)}</Text></Text>
              <Text style={st.hint}>{n < texto.length ? 'Toca para acelerar' : 'Toca para seguir ▸'}</Text>
            </Panel>
          ) : (
            <FadeIn from={8} duration={1200}>
              <Panel style={st.dlg}>
                <Text style={st.fin}>{first} ha muerto</Text>
                <Text style={st.text}>No volverá a la posada. Su nombre quedará en la crónica de vuestro viaje.</Text>
                {ev.given.length ? <Text style={st.small}>Os quedáis con lo que llevaba: {ev.given.join(', ')}. Sus armas y su armadura esperan en el baúl de la posada.</Text>
                  : <Text style={st.small}>Sus armas y su armadura esperan en el baúl de la posada.</Text>}
                <Text style={st.hint}>Toca para continuar ▸</Text>
              </Panel>
            </FadeIn>
          )}
        </View>
      </FadeIn>
    </Pressable>
  );
}

const st = StyleSheet.create({
  dlg: { minHeight: 120, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  speaker: { ...TYPE.sectionTitle, color: C.goldHi, marginBottom: 4 },
  text: { ...TYPE.narrative, color: C.text },
  unwritten: { color: 'transparent', textShadowColor: 'transparent' },
  fin: { ...TYPE.modalTitle, color: '#d8d2c8', textAlign: 'center', marginBottom: 8 },
  small: { ...TYPE.hint, color: C.textDim, marginTop: 8 },
  hint: { ...TYPE.hint, color: '#8d857a', textAlign: 'right', marginTop: 8 },
});
