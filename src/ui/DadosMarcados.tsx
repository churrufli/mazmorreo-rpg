// Dados marcados (el autor 2026-12-04): bolsa del grupo con cada dado dibujado con su forma y su número.
// Una cajita en la cabecera (mapa, pueblo y combate) y, al tocarla, el apartado con los dados en grande.
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';
import { HIGH_MARK, LOW_MARK, MAX_MARKED } from '../engine/combat';
import { DieShape } from './Overlays';

const LOW_COLOR = '#e0705a';
const EMPTY_COLOR = '#5a4a38';
/** Tipo de dado de cada marcado: de momento todos salen del d20 de botín; la forma ya admite d4, d6, d8, d10 y d12. */
const FACES = 20;

const colorOf = (v: number) => (v <= LOW_MARK ? LOW_COLOR : C.goldHi);
const slots = (marked: number[]) => Array.from({ length: MAX_MARKED }, (_, i) => marked[i]);

/** Cajita con los huecos de dados marcados; al tocarla se abre el apartado. */
export function DadosMarcados({ marked = [], size = 24, label }: { marked?: number[]; size?: number; label?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable testID="marked-dice" accessibilityRole="button" accessibilityLabel={marked.length ? `Dados marcados: ${marked.join(' y ')}` : 'Dados marcados: ninguno'}
        onPress={() => setOpen(true)} hitSlop={6} style={st.chip}>
        {label ? <Text style={st.chipLabel}>Dados</Text> : null}
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {slots(marked).map((v, i) => (v === undefined
            ? <View key={i} style={{ opacity: 0.45 }}><DieShape size={size} color={EMPTY_COLOR} value="" faces={FACES} plain /></View>
            : <DieShape key={i} size={size} color={colorOf(v)} ink={colorOf(v)} value={v} faces={FACES} plain />))}
        </View>
      </Pressable>
      {open ? <PanelDados marked={marked} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** El apartado: los dados en grande, para qué sirve cada uno y cómo se ganan. */
function PanelDados({ marked, onClose }: { marked: number[]; onClose: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={st.bg} onPress={onClose}>
        <View style={st.panel}>
          <Text style={st.title}>Dados marcados</Text>
          <Text style={st.count}>{marked.length} de {MAX_MARKED} · del grupo</Text>
          <View style={st.tray}>
            {slots(marked).map((v, i) => (
              <View key={i} style={st.slot}>
                {v === undefined
                  ? <View style={{ opacity: 0.4 }}><DieShape size={78} color={EMPTY_COLOR} value="?" faces={FACES} /></View>
                  : <DieShape size={78} color={colorOf(v)} value={v} faces={FACES} />}
                <Text style={[st.kind, v === undefined && { color: C.textDim }]}>{v === undefined ? 'Vacío' : `d${FACES} ${v <= LOW_MARK ? 'bajo' : 'alto'}`}</Text>
                <Text style={st.what}>{v === undefined ? 'Libre para el próximo' : v <= LOW_MARK ? 'Se pone sobre un enemigo: su próxima tirada saca este número' : 'Cambia el dado de un ataque fallado'}</Text>
              </View>
            ))}
          </View>
          <Text style={st.hint}>Tras cada victoria se tira un d20 de botín. Con {HIGH_MARK} o más o con {LOW_MARK} o menos, se guarda aquí ({MAX_MARKED} como mucho).</Text>
          <Text style={st.close}>Toca para cerrar</Text>
        </View>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(224,181,110,0.18)', backgroundColor: 'rgba(9,7,5,0.72)' },
  chipLabel: { fontFamily: F.rules, color: C.textDim, fontSize: 10 },
  bg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', padding: 16, justifyContent: 'center' },
  panel: { width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: C.panel, borderColor: C.gold, borderWidth: 1, borderRadius: 8, padding: 16 },
  title: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 20, textAlign: 'center' },
  count: { fontFamily: F.rules, color: C.textDim, fontSize: 13, textAlign: 'center', marginBottom: 12 },
  tray: { flexDirection: 'row', justifyContent: 'center', gap: 12, backgroundColor: C.panelHi, borderColor: C.border, borderWidth: 1, borderRadius: 8, paddingVertical: 14, paddingHorizontal: 8 },
  slot: { flex: 1, maxWidth: 150, alignItems: 'center' },
  kind: { fontFamily: F.rulesBold, color: C.text, fontSize: 14, marginTop: 6 },
  what: { fontFamily: F.rules, color: C.textDim, fontSize: 12, textAlign: 'center', marginTop: 2 },
  hint: { fontFamily: F.rules, color: C.textDim, fontSize: 13, lineHeight: 19, marginTop: 12 },
  close: { fontFamily: F.rules, color: C.gold, fontSize: 12, textAlign: 'center', marginTop: 10 },
});
