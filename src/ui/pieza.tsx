import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { fxFull } from './movimiento';

/**
 * Carta del campo como pieza física (2026-12-09): sombra de contacto en el suelo y un canto que le da grosor.
 * `lift` la eleva unos píxeles (el personaje activo); la sombra se queda en el suelo. Con movimiento reducido no se anima.
 * `grow` la amplía (la carta del turno, 2026-12-11); el canto crece con ella.
 */
export function Pieza({ lift = 0, grow = 1, w, h, children }: { lift?: number; grow?: number; w: number; h: number; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(lift)).current;
  const g = useRef(new Animated.Value(grow)).current;
  useEffect(() => {
    if (!fxFull()) { v.setValue(lift); g.setValue(grow); return; }
    const a = Animated.parallel([
      Animated.timing(v, { toValue: lift, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(g, { toValue: grow, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [lift, grow]); // eslint-disable-line react-hooks/exhaustive-deps
  const sw = w * 1.04, sh = Math.max(10, w * 0.26);
  const shadowO = v.interpolate({ inputRange: [0, 10], outputRange: [0.85, 0.6], extrapolate: 'clamp' });
  const shadowS = v.interpolate({ inputRange: [0, 10], outputRange: [1, 1.08], extrapolate: 'clamp' });
  return (
    <View style={{ width: w, height: h }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: (w - sw) / 2, top: h - sh * 0.55, opacity: shadowO, transform: [{ scaleX: Animated.multiply(shadowS, g) }] }}>
        <Svg width={sw} height={sh}>
          <Defs>
            <RadialGradient id="contacto" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#000" stopOpacity={0.85} />
              <Stop offset="0.55" stopColor="#000" stopOpacity={0.45} />
              <Stop offset="1" stopColor="#000" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={sw / 2} cy={sh / 2} rx={sw / 2} ry={sh / 2} fill="url(#contacto)" />
        </Svg>
      </Animated.View>
      <Animated.View style={{ width: w, height: h, transform: [{ translateY: Animated.multiply(v, -1) }, { scale: g }] }}>
        {/* Canto de la carta: asoma por debajo y le da grosor. */}
        <View pointerEvents="none" style={[st.thick, { width: w, height: h }]} />
        {children}
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  thick: { position: 'absolute', left: 0, top: 2.5, borderRadius: 8, backgroundColor: '#15110c', borderWidth: 1, borderColor: 'rgba(120,112,100,0.55)' },
});
