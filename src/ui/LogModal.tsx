import React, { useRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { mdiCircleSmall, mdiHeartPlus, mdiInformationOutline, mdiShieldOutline, mdiStarFourPoints, mdiSword } from '@mdi/js';
import type { LogLine } from '../engine/combat';
import { C, TYPE } from '../theme';
import { Btn, Icon, heading } from './kit';
import { groupLog } from './registro';
import { useEscritorio } from './escritorio';

/** Icono y color de cada tipo de línea del registro de combate. */
const TONE: Record<NonNullable<LogLine['c']> | 'none', { icon: string; color: string }> = {
  dmg: { icon: mdiSword, color: '#e8796b' },
  heal: { icon: mdiHeartPlus, color: '#7fcf8f' },
  big: { icon: mdiStarFourPoints, color: C.goldHi },
  miss: { icon: mdiShieldOutline, color: C.textDim },
  info: { icon: mdiInformationOutline, color: '#9fb6c9' },
  none: { icon: mdiCircleSmall, color: C.text },
};

/** Registro de todo lo que ha pasado en la partida. Con `combat`, se ordena por rondas y turnos. */
export function LogModal({ lines, combat, onClose, title = 'Registro' }: { lines: string[]; combat?: LogLine[]; onClose: () => void; title?: string }) {
  const ref = useRef<ScrollView>(null);
  // Escritorio: panel lateral a la derecha, sin tapar el tablero ni el mapa.
  const esc = useEscritorio();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={[st.logBg, esc.on && { backgroundColor: 'rgba(0,0,0,0.45)', paddingVertical: 16 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={[st.logPanel, esc.on && { width: 460, alignSelf: 'flex-end' }]}>
          <Text {...heading(1)} style={st.logTitle}>{title}</Text>
          <ScrollView ref={ref} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })} style={{ flex: 1 }}>
            {combat?.length ? groupLog(combat).map(round => (
              <View key={round.r} style={st.round}>
                <Text {...heading(2)} style={st.roundTitle}>{`Ronda ${round.r}`}</Text>
                {round.turns.map((turn, i) => (
                  <View key={i} style={st.turn}>
                    {turn.who ? <Text style={st.turnWho}>{turn.who}</Text> : null}
                    {turn.lines.map((l, k) => {
                      const tone = TONE[l.c ?? 'none'];
                      return (
                        <View key={k} style={[st.entry, { borderLeftColor: tone.color }]}>
                          <Icon path={tone.icon} size={16} color={tone.color} />
                          <Text style={[st.entryTxt, l.c && l.c !== 'info' && { color: tone.color }, l.c === 'big' && st.entryBig]}>{l.t}</Text>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            )) : lines.length ? lines.map((l, i) => <Text key={i} style={[st.logLine, l.startsWith('—') && st.logZone]}>{l}</Text>) : <Text style={st.logLine}>Aún no ha pasado nada.</Text>}
          </ScrollView>
          <Btn label="Cerrar" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  logBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', padding: 16, paddingVertical: 50 },
  logPanel: { flex: 1, backgroundColor: C.panel, borderColor: C.gold, borderWidth: 1, borderRadius: 8, padding: 14 },
  logTitle: { ...TYPE.modalTitle, color: C.goldHi, textAlign: 'center', marginBottom: 8 },
  logLine: { ...TYPE.reading, color: C.text, marginBottom: 6 },
  logZone: { ...TYPE.sectionTitle, color: C.gold, textAlign: 'center', marginTop: 6 },
  round: { marginBottom: 10 },
  roundTitle: { ...TYPE.sectionTitle, color: C.gold, textAlign: 'center', borderBottomWidth: 1, borderBottomColor: C.border, paddingBottom: 3, marginBottom: 6 },
  turn: { backgroundColor: '#0004', borderRadius: 6, padding: 6, marginBottom: 6 },
  turnWho: { ...TYPE.smallTitle, color: C.goldHi, marginBottom: 4 },
  entry: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, borderLeftWidth: 3, paddingLeft: 6, paddingVertical: 2, marginBottom: 3 },
  entryTxt: { ...TYPE.caption, flex: 1, color: C.text },
  entryBig: { ...TYPE.inlineEmphasis },
});
