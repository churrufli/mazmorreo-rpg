import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG, ImgKey } from '../assets';
import { C, P, P_CLARO, TYPE } from '../theme';
import { useStore } from '../store';
import { Bg, Btn, Icon, Panel, T, Tono, heading } from '../ui/kit';
import { mdiCommentQuoteOutline, mdiMapMarkerPath } from '@mdi/js';
import { ITEMS, MONSTERS } from '../data/srd';
import { MAX_ITEMS, itemOwnership, keeps, longRest, needsRest, newItem, shortRest } from '../engine/rules';
import { decisionNotes, reopenScenes, sceneSpent } from '../engine/escenas';
import { FeatPicker } from '../ui/FeatPicker';
import { CLASSES } from '../data/srd';
import * as storage from '../storage';
import { Card, CardModal, charInfo } from '../ui/Card';
import { FichaObjeto } from '../ui/FichaObjeto';
import { FaceImage } from '../ui/FaceImage';
import { FadeIn, PopIn, Portrait } from '../ui/Overlays';
import { EASE, fxOn } from '../ui/movimiento';
import { ADV_LIST, ADVS, MEJORES, TOWNS, TownId, advOf, speaker, wonAdv } from '../engine/aventuras';
import { bossPrep, pendingNotes, itemOutside, zoneArt, type DialogueLine } from '../engine/dungeon';
import { entryLevel } from '../engine/desarrollador';
import { shopStock } from '../engine/botin';
import { finaleShown, nereaDone, nereaLines, nereaNext, piezasEnBaul, robLines, robPending } from '../engine/isla';
import { allyCap, finishTalk, nextTalk, short, talkLines, talksDone } from '../engine/posada';
import { resumen } from '../engine/hechos';
import { Dialogue } from '../ui/Overlays';
import { Galeria } from './Galeria';
import { Recorrido } from './Recorrido';
import { OptionsButton } from '../ui/Settings';
import { useEscritorio } from '../ui/escritorio';
import { DadosMarcados } from '../ui/DadosMarcados';
import { WEB_BAR } from '../platform';

type Place = 'menu' | 'tienda' | 'templo' | 'posada' | 'puerta' | 'diario' | 'galeria';
const HEAL_COST = 10;
const REVIVE_COST = 50;
/** Quitar la maldición de la momia (Levantar maldición del SRD). */
const CURSE_COST = 30;
/** El tendero paga la mitad; por los objetos mágicos (100 po o más), la cuarta parte: si no, sobra oro. */
export const sellPrice = (value: number) => Math.floor(value / (value >= 100 ? 4 : 2));

/** Lo que se ve el nombre del pueblo al llegar desde otro, antes del menú. */
const ARRIVAL_MS = 3000;
/** Donaciones voluntarias (el juego es gratis). */
const KOFI = 'https://ko-fi.com/hernifreak';

export function Town() {
  const { game, edit, leaveTown, travel } = useStore();
  const g = game!;
  const ins = useSafeAreaInsets();
  const esc = useEscritorio();
  // Lugares del pueblo en dos columnas; en el móvil, sin subtítulo, para que la ilustración del pueblo se vea entera arriba (el autor 2026-12-30, opción C).
  const placeBtn = { width: '49%' as const };
  const [place, setPlace] = useState<Place>('menu');
  // Al volver desde cualquier mapa, entrar siempre al menú principal del pueblo.
  useEffect(() => {
    if (game?.place === 'town') { setPlace('menu'); setNote(''); }
  }, [game?.place]);
  // Botón Atrás de Android: desde tienda, templo, posada, diario o puerta vuelve al menú del pueblo.
  useEffect(() => {
    if (place === 'menu') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPlace('menu'); setNote(''); return true; });
    return () => sub.remove();
  }, [place]);
  const [who, setWho] = useState(g.party[0].id);
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<string>();
  const [chestSel, setChestSel] = useState<string>();
  const [bagSel, setBagSel] = useState<string>();
  const piezas = piezasEnBaul(g).filter(Boolean).length;
  const [selling, setSelling] = useState<string>();
  const [buying, setBuying] = useState<string>();
  const [asking, setAsking] = useState(false);
  // Isla: veteranos elegidos para salir con el héroe.
  const [vets, setVets] = useState<string[]>([]);
  const [talk, setTalk] = useState<{ id: string; n: number }>();
  // Isla: el robo del baúl al llegar a Puertosal y las charlas con Nerea.
  const [story, setStory] = useState<{ lines: DialogueLine[]; nerea?: string }>();
  // Al llegar desde otro pueblo: primero el nombre sobre su ilustración y, tras tres segundos, el menú.
  const [arrival, setArrival] = useState<string>();
  useEffect(() => {
    if (!arrival) return;
    const t = setTimeout(() => setArrival(undefined), ARRIVAL_MS);
    return () => clearTimeout(t);
  }, [arrival]);
  const buyer = g.party.find(c => c.id === who) ?? g.party[0];
  const townId: TownId = g.town ?? 'valdescarcha';
  const town = TOWNS[townId];
  const adv = ADVS[town.adv];
  // Modo desarrollador: oro infinito (comprar, curar y resucitar no cuestan nada).
  const dev = storage.getDevOpt('oro');
  const pay = (n: number) => (dev ? 0 : n);
  const afford = (n: number) => dev || g.gold >= n;
  const devViajar = storage.getDevOpt('viajar');
  const devNivel = storage.getDevOpt('nivel');
  const sold = g.sold?.[townId] ?? [];
  const firstDone = g.won || !!g.wins?.length;
  // Lo que se vende depende de los enemigos de la aventura del pueblo (el autor 2026-11-20).
  const base = shopStock(townId);
  const stock = [...base, ...(firstDone ? MEJORES : []), ...sold.filter((id, i) => !base.includes(id) && !(firstDone && MEJORES.includes(id)) && sold.indexOf(id) === i)];
  const started = !!g.saved?.[adv.data.zones[0].id] || (advOf(g.zone) === town.adv && g.visited.length > 0);
  const prevOf = (t: TownId) => ADVS[TOWNS[t].adv].prev;
  // La siguiente aventura se abre al vencer al jefe de la anterior (el autor 2026-11-06).
  const open = (t: TownId) => { const p = prevOf(t); return !p || devViajar || wonAdv(g, p); };
  const lockText = (t: TownId) => {
    const p = ADVS[prevOf(t)!];
    return `Vence al jefe de ${p.name} para abrir el camino`;
  };

  const say = (t: string) => setNote(t);
  const living = g.party.filter(c => !c.dead);
  // Bosque y montaña: hasta que se une su primer aliado, un compañero de otra aventura puede acompañar al héroe al principio.
  const firstStart = !!adv.prev && !g.party.some(c => c.adv === town.adv);
  const escorts = firstStart ? living.filter(c => !c.isHero && (c.adv ?? 'hondaroca') !== town.adv) : [];
  // Compañeros para la próxima salida: los elegidos en la posada o, si no se eligió nunca, los de esta aventura.
  const allies = g.party.filter(c => !c.isHero);
  const cap = allyCap(g, town.adv);
  const going = firstStart ? [] : (g.chosen ? allies.filter(c => g.chosen!.includes(c.id)) : allies.filter(c => (c.adv ?? 'hondaroca') === town.adv)).slice(0, cap);
  const go2 = () => (escorts.length ? setAsking(true) : (setPlace('menu'), leaveTown()));
  // Barra común para tienda y baúl: tocar otro personaje lo selecciona; repetir toque abre su ficha.
  const renderPartyBar = () => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginVertical: 8 }}
      contentContainerStyle={{ flexDirection: 'row', gap: 10, paddingHorizontal: 3 }}>
      {living.map(c => (
        <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Seleccionar o ver ficha de ${c.name}`}
          onPress={() => { if (who === c.id) setSheet(c.id); else { setWho(c.id); setBagSel(undefined); setChestSel(undefined); setBuying(undefined); setSelling(undefined); } }}
          style={{ alignItems: 'center', minWidth: 70, padding: 4, borderRadius: 8, borderWidth: 1, borderColor: who === c.id ? C.goldHi : C.border, backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <View style={{ borderRadius: 24, borderWidth: who === c.id ? 3 : 1, borderColor: who === c.id ? C.goldHi : C.gold, overflow: 'hidden' }}>
            <FaceImage img={c.img} size={42} />
          </View>
          <Text style={{ ...TYPE.hudEmphasis, color: who === c.id ? C.goldHi : C.text, marginTop: 3 }}>{c.name.split(' ')[0]}</Text>
          <Text style={{ ...TYPE.micro, color: C.textDim }}>Mochila {c.items.length}/{MAX_ITEMS}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );


  if (arrival) {
    return (
      <FadeIn key="arrival" from={0} duration={600} style={{ flex: 1 }}>
        <Bg src={IMG[town.bg.menu]} dim={0.05} wash>
          <Pressable testID="town-arrival" style={st.arrival} onPress={() => setArrival(undefined)} accessibilityRole="button" accessibilityLabel={`Llegasteis a ${arrival}. Toca para continuar.`}>
            <FadeIn delay={400} duration={700} from={12} style={st.arrivalBox}>
              <Text style={st.arrivalTxt}>{`Llegasteis a ${arrival}`}</Text>
            </FadeIn>
          </Pressable>
        </Bg>
      </FadeIn>
    );
  }

  // Cada lugar toma el color de su botón del pueblo (el autor 2026-11-29: menos dorado).
  const tono = TONO[place];
  const rejilla = place === 'menu' && !esc.on;
  const subOf = (t: string) => (esc.on ? t : undefined);
  const charlas = allies.some(c => nextTalk(g, c) !== undefined);
  const hc = tono ? { color: P_CLARO[tono] } : undefined;
  return (
    // Al cambiar de lugar, la ilustración nueva entra con un fundido.
    <FadeIn key={place} from={0} duration={500} style={{ flex: 1 }}>
    <Bg src={IMG[town.bg[place === 'diario' ? 'posada' : place === 'galeria' ? 'menu' : place]]} dim={place === 'menu' ? (esc.on ? 0.15 : 0) : 0.45} full={esc.on} wash>
      {/* Escritorio: tienda, posada y galería usan un ancho mayor (dos columnas); el pueblo, algo más que la columna normal (el autor 2026-11-25); el resto, la columna normal. */}
      <View style={esc.on ? { flex: 1, alignSelf: 'center', width: WIDE.includes(place) ? Math.min(esc.width - 48, 1120) : place === 'menu' ? Math.min(esc.width - 48, 860) : esc.col } : { flex: 1 }}>
      {/* Cabecera en una sola línea (el autor 2026-12-30): en la web no deja hueco arriba para el menú ☰, sino a su izquierda. */}
      <View style={[st.top, { paddingTop: Math.max(0, ins.top - WEB_BAR) + 8 }, Platform.OS === 'web' && !esc.on && { paddingRight: WEB_BAR + 8 }]}>
        <Text {...heading(1)} style={[st.title, hc]}>{place === 'menu' ? town.name : place === 'galeria' ? 'Galería' : place[0].toUpperCase() + place.slice(1)}</Text>
        <View style={st.topRight}>
          <DadosMarcados marked={g.marked} />
          {dev ? <Text style={st.gold}>∞ po</Text> : <GoldCount n={g.gold} />}
          {place !== 'menu' ? <Btn small label="Volver" onPress={() => { setPlace('menu'); say(''); }} /> : null}
          <OptionsButton />
        </View>
      </View>
      {/* El templo deja ver la ilustración arriba; en el resto, la imagen se ve un segundo y luego aparece el contenido a pantalla completa. */}
      {place === 'templo' || rejilla ? <View style={{ flex: 1 }} /> : null}
      <ScrollView key={place} style={place === 'templo' ? { maxHeight: '62%' } : rejilla ? { flexGrow: 0, flexShrink: 1 } : { flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 12, paddingBottom: ins.bottom + 12 }}>
        <FadeIn delay={place === 'templo' ? 150 : 500} duration={450} from={6}>
        <Tono.Provider value={tono}>
        {note ? <Text style={st.note}>{note}</Text> : null}
        {place === 'menu' ? (
          <Panel style={rejilla ? { backgroundColor: 'rgba(14,11,8,0.30)' } : undefined}>
            <Btn primary img={zoneArt(adv.data.zones[0].id).bg} label={started ? 'Volver a la mazmorra' : 'Ir a la mazmorra'}
              sub={`${g.backs?.[town.adv] ? 'Apareces en el punto de descanso' : started ? 'Donde dejasteis la aventura' : 'Empieza la aventura'}${allies.length ? ` · ${going.length ? `Con ${going.map(short).join(', ')}` : 'Solo'}` : ''}`} onPress={go2} />
            {g.news?.length ? (
              <View style={st.escort}>
                <Text {...heading(2)} style={[st.h, hc]}>Novedades</Text>
                {/* Un aviso por tarjeta; los viajes nuevos, destacados aparte de los rumores (el autor 2026-12-02). */}
                {[...g.news].sort((a, b) => +/^Ya podéis viajar/.test(b) - +/^Ya podéis viajar/.test(a)).map((n, i) => {
                  const viaje = /^Ya podéis viajar/.test(n);
                  return (
                    <View key={i} style={[st.newsRow, viaje && st.newsTrip]}>
                      <Icon path={viaje ? mdiMapMarkerPath : mdiCommentQuoteOutline} size={18} color={viaje ? C.goldHi : C.gold} />
                      <Text style={[st.newsTxt, viaje && st.newsTripTxt]}>{n}</Text>
                    </View>
                  );
                })}
                <Btn small label="Entendido" onPress={() => edit(gg => { gg.news = []; }, true)} />
              </View>
            ) : null}
            {asking ? (
              <View style={st.escort}>
                <Text {...heading(2)} style={[st.h, hc]}>{adv.veterans ? `¿Quiénes te acompañan ${adv.escortWhere}?` : `¿Quién te acompaña ${adv.escortWhere}?`}</Text>
                <Text style={st.itemDesc}>{adv.veterans
                  ? `Elige ${adv.veterans === 2 ? 'dos' : adv.veterans} compañeros de vuestras aventuras. ${speaker(adv.sub).name}, de ${town.name}, se unirá a vosotros en la costa.`
                  : `Irá contigo hasta que se una a vosotros alguien de ${adv.id === 'tumba' ? 'la tumba' : adv.id === 'montana' ? 'la montaña' : 'el bosque'}; entonces volverá al pueblo.`}</Text>
                {/* Con la cara de cada uno a la izquierda, para reconocerlo de un vistazo (el autor 2026-11-26). */}
                {escorts.map(c => {
                  const on = vets.includes(c.id);
                  const pick = () => (adv.veterans
                    ? setVets(on ? vets.filter(x => x !== c.id) : vets.length < adv.veterans ? [...vets, c.id] : vets)
                    : (setAsking(false), setPlace('menu'), leaveTown(c.id)));
                  return (
                    <View key={c.id} style={st.faceRow}>
                      <Portrait img={c.img} size={44} />
                      <Btn style={{ flex: 1 }} small primary={on} label={on ? `✓ ${c.name}` : c.name} sub={`${CLASSES[c.cls].name} · nivel ${c.level} · ${c.hp}/${c.maxHp} PG`} onPress={pick} />
                    </View>
                  );
                })}
                {adv.veterans
                  ? <Btn label="Partir" disabled={vets.length < Math.min(adv.veterans, escorts.length)} onPress={() => { setAsking(false); setPlace('menu'); leaveTown(vets); setVets([]); }} />
                  : <Btn label="Ir solo" onPress={() => { setAsking(false); setPlace('menu'); leaveTown(); }} />}
                <Btn small label="Cancelar" onPress={() => { setAsking(false); setVets([]); }} />
              </View>
            ) : null}
            {/* Escritorio: los lugares en dos columnas para que quepan sin desplazar. */}
            <View style={st.placeGrid}>
            <Btn tint={P.rojo} img={town.bg.tienda} label="Tienda" sub={subOf('Comprar y vender')} style={placeBtn} onPress={() => { setPlace('tienda'); say(''); }} />
            <Btn tint={P.azul} img={town.bg.templo} label="Templo" sub={subOf('Curar heridas pagando oro')} style={placeBtn} onPress={() => { setPlace('templo'); say(''); }} />
            <Btn tint={P.verde} img={town.bg.posada} label="Posada" sub={subOf(charlas ? 'Descansar, elegir compañeros y charlar (hay charlas nuevas)' : 'Descansar, elegir compañeros y charlar')} badge={charlas && !esc.on ? { text: 'Charlas nuevas', color: C.goldHi } : undefined} style={placeBtn} onPress={() => { setPlace('posada'); say(''); }} />
            {townId === 'puertosal' && nereaNext(g) ? <Btn tint={P.turquesa} img="pnj_nerea" label="Hablar con Nerea" sub="La farera de Puertosal tiene algo que contaros" style={{ width: '100%' }} onPress={() => { const k = nereaNext(g)!; setStory({ lines: nereaLines(k), nerea: k }); }} /> : null}
            <Btn tint={P.ciruela} img="escena_carta_emisarios" label="Diario" sub={subOf('Historias y diálogos vividos')} style={placeBtn} onPress={() => { setPlace('diario'); say(''); }} />
            <Btn tint={P.turquesa} img={town.bg.puerta} label="Puerta del pueblo" sub={subOf('Viajar por el reino')} style={placeBtn} onPress={() => { setPlace('puerta'); say(''); }} />
            <Btn tint={P.piedra} img="mapa_reino" label="Galería" sub={subOf('Personajes, bestiario, lugares y tesoros')} style={placeBtn} onPress={() => { setPlace('galeria'); say(''); }} />
            </View>
            <View style={st.partyRow}>
              {g.party.map(c => <View key={c.id} style={{ margin: 2 }}><Card info={charInfo(c)} width={70} dim={c.dead} onPress={() => setSheet(c.id)} /></View>)}
            </View>
          </Panel>
        ) : null}
        {place === 'galeria' ? <Galeria g={g} /> : null}
        {place === 'tienda' ? (
          <Panel>
            <Cols on={esc.on}
              a={<>
            <Text {...heading(2)} style={[st.h, hc]}>Personajes · toca el seleccionado para ver su ficha</Text>
            {renderPartyBar()}
              </>}
              b={<>
            <Text {...heading(2)} style={[st.h, hc]}>Comprar</Text>
            {buyer.items.length >= MAX_ITEMS ? <Text style={st.full}>Inventario lleno: {buyer.name.split(' ')[0]} no puede llevar más objetos. Vende algo o elige a otro.</Text> : null}
            {stock.map(id => buying === id ? (
              <View key={id} style={st.confirm}>
                <FichaObjeto id={id} owner={buyer} value={false} />
                <Text style={st.itemName}>¿Comprar {ITEMS[id].name} para {buyer.name.split(' ')[0]} por {pay(ITEMS[id].value)} po?</Text>
                <Text style={st.itemDesc}>{itemOwnership([...g.party, ...(g.bench ?? []), ...(g.captive ? [g.captive] : [])], id)}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn small primary label="Comprar" disabled={!afford(ITEMS[id].value) || buyer.items.length >= MAX_ITEMS} onPress={() => {
                    if (!afford(ITEMS[id].value) || buyer.items.length >= MAX_ITEMS) return;
                    edit(gg => {
                      gg.gold -= pay(ITEMS[id].value);
                      gg.party.find(c => c.id === buyer.id)!.items.push(newItem(id));
                      // Lo que se vendió aquí se puede recomprar una vez por cada unidad vendida.
                      const list = gg.sold?.[townId] ?? [];
                      const i = list.indexOf(id);
                      if (i >= 0) gg.sold = { ...gg.sold, [townId]: list.filter((_, j) => j !== i) };
                    }, true);
                    setBuying(undefined);
                    say(`${buyer.name} compra ${ITEMS[id].name}.`);
                  }} />
                  <Btn small label="No" onPress={() => setBuying(undefined)} />
                </View>
              </View>
            ) : (
              <ItemRow key={id} img={ITEMS[id].img} name={ITEMS[id].name} desc={ITEMS[id].desc} price={`${ITEMS[id].value} po`}
                disabled={!afford(ITEMS[id].value) || buyer.items.length >= MAX_ITEMS}
                onPress={() => setBuying(id)} />
            ))}
              </>}
              c={<>
            <Text {...heading(2)} style={[st.h, hc]}>Vender (mitad de su valor)</Text>
            {buyer.items.filter(it => !keeps(it)).map(it => {
              const v = sellPrice(ITEMS[it.id].value);
              return selling === it.uid ? (
                <View key={it.uid} style={st.confirm}>
                  <FichaObjeto id={it.id} owner={buyer} item={it} value={false} />
                  <Text style={st.itemName}>¿Vender {ITEMS[it.id].name} por {v} po?</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn small primary label="Vender" onPress={() => {
                      edit(gg => {
                        const c = gg.party.find(x => x.id === buyer.id)!;
                        c.items = c.items.filter(i => i.uid !== it.uid);
                        gg.gold += v;
                        gg.sold = { ...gg.sold, [townId]: [...(gg.sold?.[townId] ?? []), it.id] };
                      }, true);
                      setSelling(undefined);
                      say(`Vendido: ${ITEMS[it.id].name}. Sigue a la venta en la tienda.`);
                    }} />
                    <Btn small label="No" onPress={() => setSelling(undefined)} />
                  </View>
                </View>
              ) : (
                <ItemRow key={it.uid} img={ITEMS[it.id].img} name={ITEMS[it.id].name} desc={ITEMS[it.id].desc} price={`+${v} po`} onPress={() => setSelling(it.uid)} />
              );
            })}
            {buyer.items.some(keeps) ? <Text style={st.itemDesc}>Las llaves no se venden.</Text> : null}
              </>} />
          </Panel>
        ) : null}
        {place === 'templo' ? (
          <Panel>
            <T>El sacerdote cura heridas por {HEAL_COST} po por persona y devuelve la vida a los caídos por {REVIVE_COST} po.</T>
            {g.party.map(c => c.dead ? (
              <Btn key={c.id} img={c.img} label={c.petrified ? `Devolver a ${c.name} a la carne` : `Resucitar a ${c.name}`} sub={`${REVIVE_COST} po`} disabled={!afford(REVIVE_COST)}
                onPress={() => { edit(gg => { const x = gg.party.find(y => y.id === c.id)!; gg.gold -= pay(REVIVE_COST); x.dead = false; x.petrified = false; longRest(x); }, true); say(c.petrified ? `La piedra se agrieta: ${c.name} vuelve a moverse.` : `${c.name} vuelve a la vida.`); }} />
            ) : c.cursed ? (
              <Btn key={c.id} img={c.img} label={`Quitar la maldición a ${c.name}`} sub={`${c.hp}/${c.maxHp} PG · ${CURSE_COST} po · queda curado`} disabled={!afford(CURSE_COST)}
                onPress={() => { edit(gg => { const x = gg.party.find(y => y.id === c.id)!; gg.gold -= pay(CURSE_COST); x.cursed = false; x.hp = x.maxHp; }, true); say(`El sacerdote rompe la maldición de ${c.name}.`); }} />
            ) : c.hp < c.maxHp ? (
              <Btn key={c.id} img={c.img} label={`Curar a ${c.name}`} sub={`${c.hp}/${c.maxHp} PG · ${HEAL_COST} po`} disabled={!afford(HEAL_COST)}
                onPress={() => { edit(gg => { const x = gg.party.find(y => y.id === c.id)!; gg.gold -= pay(HEAL_COST); x.hp = x.maxHp; }, true); say(`${c.name} queda curado.`); }} />
            ) : null)}
            {g.party.every(c => !c.dead && !c.cursed && c.hp >= c.maxHp) ? <Text style={st.itemDesc}>No es necesario: nadie está herido ni ha caído.</Text> : null}
          </Panel>
        ) : null}
        {place === 'posada' ? (
          <Panel>
            <Cols on={esc.on}
              a={<>
            <T>La posada ofrece cama caliente y un rincón tranquilo para escribir el diario.</T>
            {/* Un descanso largo por zona: solo se duerme de verdad tras terminar una zona; si no, descanso corto. */}
            {/* Función que se llama en el acto, no un componente. */}
            {/* eslint-disable-next-line react/no-unstable-nested-components */}
            {(() => {
              // La posada siempre da descanso largo (el autor 2026-11-06: el descanso largo solo se hace aquí).
              const full = true;
              // Pruebas falladas por completo: el descanso largo de la posada las reabre (el autor 2026-11-05).
              const retry = full && Object.keys(g.scenes ?? {}).some(id => sceneSpent(g, id));
              const need = full ? needsRest(g.party, true) || retry : g.party.some(c => !c.dead && ((c.hp < c.maxHp && c.hitDice > 0) || c.secondWind < 2));
              const sub = !need ? (full ? 'No es necesario: estáis descansados' : 'No es necesario: ya no os quedan dados de golpe que gastar')
                : full ? 'Descanso largo y guardar' : 'Solo descanso corto: terminad una zona para un descanso largo';
              return (
                <Btn label={full ? 'Descansar (gratis)' : 'Descanso corto (gratis)'} off={!need} sub={sub}
                  onPress={!need ? () => say(sub) : full
                    ? () => { let n = 0; edit(gg => { gg.party.forEach(longRest); gg.restReady = false; n = reopenScenes(gg); }, true); say(`El grupo descansa toda la noche.${n ? ' Las pruebas que fallasteis se pueden volver a intentar.' : ''} Partida guardada.`); }
                    : () => { let lines: string[] = []; edit(gg => { lines = gg.party.filter(c => !c.dead).map(c => `${c.name} recupera ${shortRest(c, gg.rng)} PG.`); }, true); say(`Descanso corto. ${lines.join(' ')}`); }} />
              );
            })()}
            <Btn label="Guardar partida" onPress={() => { storage.save(g); say('Partida guardada.'); }} />
              </>}
              b={<>
            {/* Baúl de la posada, el mismo en todos los pueblos (el autor 2026-11-06). */}
            <Text {...heading(2)} style={[st.h, hc]}>Personajes · toca el seleccionado para ver su ficha</Text>
            {renderPartyBar()}
            <Text {...heading(2)} style={[st.h, hc]}>Baúl de la posada</Text>
            {(g.trophies ?? []).length ? <Text style={st.itemDesc}>Trofeos: {(g.trophies ?? []).map(id => ITEMS[id]?.name ?? id).join(', ')}. No se venden.</Text> : null}
            {/* Las cinco piezas de la concha de los monjes que hay en el baúl; tras el robo, faltan. */}
            {piezas || g.flags?.includes('robo') ? <Text style={st.itemDesc}>{piezas ? `Piezas de la concha de los monjes: ${piezas} de 5.` : 'Las piezas de la concha de los monjes han desaparecido del baúl.'}</Text> : null}
            <Text style={st.itemDesc}>Inventario de {buyer.name} · {buyer.items.length}/{MAX_ITEMS}. Toca un objeto para guardarlo.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
              {Array.from({ length: MAX_ITEMS }).map((_, i) => {
                const it = buyer.items[i];
                return <Pressable key={i} accessibilityRole="button" accessibilityLabel={it ? ITEMS[it.id].name : 'Hueco libre'} onPress={() => { if (it) { setBagSel(it.uid); setChestSel(undefined); } }}
                  style={{ width: 56, height: 56, borderWidth: 1.5, borderRadius: 6, borderColor: it?.uid === bagSel ? C.gold : C.border, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                  {it ? <PopIn key={it.uid}><Image source={IMG[ITEMS[it.id].img]} style={{ width: 48, height: 48 }} /></PopIn> : null}
                </Pressable>;
              })}
            </View>
            {buyer.items.find(i => i.uid === bagSel) ? <FichaObjeto id={buyer.items.find(i => i.uid === bagSel)!.id} owner={buyer} item={buyer.items.find(i => i.uid === bagSel)} /> : null}
            {buyer.items.find(i => i.uid === bagSel) ? <Btn small label={`Guardar ${ITEMS[buyer.items.find(i => i.uid === bagSel)!.id].name} ↓`}
              onPress={() => { const uid = bagSel!; edit(gg => { const c = gg.party.find(x => x.id === buyer.id)!; const it = c.items.find(x => x.uid === uid); if (!it || keeps(it)) return; c.items = c.items.filter(x => x.uid !== uid); gg.chest = [...(gg.chest ?? []), it]; }, true); setBagSel(undefined); }} /> : null}
            <Text style={st.itemDesc}>Baúl · {(g.chest ?? []).length} objetos. Selecciona uno para sacarlo al inventario del personaje elegido.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
              {(g.chest ?? []).map(it => <Pressable key={it.uid} accessibilityRole="button" accessibilityLabel={ITEMS[it.id].name} onPress={() => { setChestSel(it.uid); setBagSel(undefined); }}
                style={{ width: 56, height: 56, borderWidth: 1.5, borderRadius: 6, borderColor: chestSel === it.uid ? C.gold : C.border, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                <PopIn><Image source={IMG[ITEMS[it.id].img]} style={{ width: 48, height: 48 }} /></PopIn>
              </Pressable>)}
            </View>
            {(g.chest ?? []).find(i => i.uid === chestSel) ? <>
              <FichaObjeto id={(g.chest ?? []).find(i => i.uid === chestSel)!.id} owner={buyer} />
              <Btn small label={`Sacar ↑ para ${buyer.name}`} onPress={() => {
                if (buyer.items.length >= MAX_ITEMS) { say('Inventario lleno.'); return; }
                const uid = chestSel!;
                edit(gg => { const it = (gg.chest ?? []).find(x => x.uid === uid); const c = gg.party.find(x => x.id === buyer.id); if (!it || !c || c.items.length >= MAX_ITEMS) return; gg.chest = (gg.chest ?? []).filter(x => x.uid !== uid); c.items.push(it); }, true);
                setChestSel(undefined);
              }} />
              <Text style={st.itemDesc}>Las armas y armaduras se equipan automáticamente según las reglas de la clase al incorporarlas al inventario.</Text>
            </> : null}
              </>}
              c={<>
            {allies.length ? (
              <View>
                <Text {...heading(2)} style={[st.h, hc]}>Compañeros para la próxima salida</Text>
                <Text style={st.itemDesc}>{firstStart ? `Al empezar ${adv.name} solo os acompaña uno: lo eliges al salir hacia la mazmorra. Los demás esperan aquí y suben de nivel con el grupo.` : `Elige hasta ${cap}${cap < 3 ? ` (en esta zona de ${adv.name} no caben más)` : ''}. Los demás esperan aquí y suben de nivel con el grupo.`}</Text>
                {firstStart ? null : allies.map(c => {
                  const on = going.includes(c);
                  return (
                    <View key={c.id} style={st.faceRow}>
                      <Portrait img={c.img} size={44} />
                      <Btn style={{ flex: 1 }} small primary={on} label={`${on ? '✓ ' : ''}${c.name}`} sub={`${CLASSES[c.cls].name} · nivel ${c.level}${c.inspired || c.restInsp ? ' · Inspiración heroica' : ''}`}
                        onPress={() => edit(gg => {
                          const cur = gg.chosen ?? going.map(x => x.id);
                          gg.chosen = on ? cur.filter(x => x !== c.id) : cur.length < cap ? [...cur, c.id] : cur;
                          if (!on && cur.length >= cap) say(`Ya van ${cap}: quita a alguien antes.`);
                        }, true)} />
                    </View>
                  );
                })}
                <Text {...heading(2)} style={[st.h, hc]}>Charlas</Text>
                <T>Cada dos zonas superadas juntos abren una charla con ese aliado, hasta tres. 1.ª: Inspiración heroica, repite un ataque o una prueba fallidos una vez por aventura. 2.ª: os regala una poción de curación mayor. 3.ª: la inspiración vuelve en cada zona.</T>
                {allies.map(c => {
                  const n = nextTalk(g, c);
                  const done = talksDone(g, c.id);
                  return <Btn key={c.id} img={c.img} small off={n === undefined} label={`Hablar con ${short(c)}`}
                    sub={n !== undefined ? `Charla ${n + 1} de 3` : done >= 3 ? 'Afinidad máxima' : 'Superad más zonas juntos para seguir hablando'}
                    onPress={() => (n === undefined ? undefined : setTalk({ id: c.id, n }))} />;
                })}
              </View>
            ) : null}
              </>} />
          </Panel>
        ) : null}
        {place === 'puerta' ? (
          <Panel>
            <T>Más allá de la puerta se extiende el reino. ¿Adónde viajáis?</T>
            {(Object.keys(TOWNS) as TownId[]).filter(t => t !== townId).map(t => (
              <Btn key={t} img={TOWNS[t].bg.menu} label={`Viajar a ${TOWNS[t].name}`} disabled={!open(t)}
                sub={open(t) ? `Pueblo de ${ADVS[TOWNS[t].adv].name}${devNivel ? ` · el grupo empieza con nivel ${entryLevel(TOWNS[t].adv)}, sus compañeros y su equipo` : ''}` : lockText(t)}
                onPress={() => { const robo = t === 'puertosal' && robPending(g); travel(t); setPlace('menu'); say(''); setArrival(TOWNS[t].name); if (robo) setStory({ lines: robLines() }); }} />
            ))}
          </Panel>
        ) : null}
        {place === 'diario' ? <Diary /> : null}
        </Tono.Provider>
        </FadeIn>
      </ScrollView>
      </View>
      {sheet ? (
        <CardModal key={sheet} char={g.party.find(c => c.id === sheet)} info={charInfo(g.party.find(c => c.id === sheet)!)} party={g.party} others={g.party.filter(c => c.id !== sheet).map(c => ({ key: c.id, info: charInfo(c) }))} onPick={setSheet} town={town.name} onClose={() => setSheet(undefined)}
          onUse={(uid, to) => { let t = ''; edit(gg => { t = itemOutside(gg, sheet, uid, to); }, true); say(t); }}
          onGive={(uid, to) => edit(gg => {
            const from = gg.party.find(c => c.id === sheet)!;
            const dest = gg.party.find(c => c.id === to)!;
            const it = from.items.find(i => i.uid === uid);
            if (it && dest.items.length < MAX_ITEMS) { from.items = from.items.filter(i => i.uid !== uid); dest.items.push(it); }
          }, true)} />
      ) : null}
      <FeatPicker />
      {story ? (
        <Dialogue lines={story.lines} hero={{ name: (g.party.find(c => c.isHero) ?? g.party[0]).name, img: (g.party.find(c => c.isHero) ?? g.party[0]).img }}
          onDone={() => { if (story.nerea) edit(gg => nereaDone(gg, story.nerea!), true); setStory(undefined); }} />
      ) : null}
      {talk ? (
        <Dialogue lines={talkLines(talk.id, talk.n)} hero={{ name: (g.party.find(c => c.isHero) ?? g.party[0]).name, img: (g.party.find(c => c.isHero) ?? g.party[0]).img }}
          onDone={() => { let out: string[] = []; edit(gg => { out = finishTalk(gg, talk.id); }, true); say(out.join(' ')); setTalk(undefined); }} />
      ) : null}
    </Bg>
    </FadeIn>
  );
}

/** Personajes que han hablado en el diario (sin el héroe ni el narrador), en el orden en que aparecieron. */
const known = (lines: { s: string }[]) => {
  const ids = [...new Set(lines.map(d => d.s))].filter(s => s !== 'hero' && s !== 'narrator');
  return ids.map(speaker).filter(sp => sp.name && sp.img);
};

/** Diario: diálogos vividos en cada aventura, con el retrato de quien habla, y la intro para volver a verla. */
function Diary() {
  const { game, showIntro, showEnding } = useStore();
  const g = game!;
  const hero = g.party.find(c => c.isHero) ?? g.party[0];
  const played = ADV_LIST.filter(a => a.id === 'hondaroca' || advOf(g.zone) === a.id || g.saved?.[a.data.zones[0].id] || g.diary?.some(d => d.a === a.id));
  return (
    <>
      {played.map(a => {
        const lines = (g.diary ?? []).filter(d => d.a === a.id);
        return (
          <Panel key={a.id} style={{ marginBottom: 10 }}>
            <Text {...heading(2)} style={[st.h, { color: P_CLARO[P.ciruela] }]}>{a.name}</Text>
            <Btn small label="Ver la introducción" onPress={() => showIntro(a.id)} />
            {wonAdv(g, a.id) ? <Btn small label="Ver el final de la aventura" onPress={() => showEnding(a.id)} /> : null}
            {pendingNotes(g, a.id).length ? (
              <View style={{ marginVertical: 6 }}>
                <Text style={st.diaryWho}>Pendientes</Text>
                {pendingNotes(g, a.id).map((t, i) => <Text key={i} style={[st.itemDesc, { color: C.text }]}>• {t}</Text>)}
              </View>
            ) : null}
            {/* Lo que decidió el grupo en las escenas de decisión (solo la opción elegida). */}
            {decisionNotes(g, a.id).length ? (
              <View style={{ marginVertical: 6 }}>
                <Text style={st.diaryWho}>Decisiones</Text>
                {decisionNotes(g, a.id).map((t, i) => <Text key={i} style={[st.itemDesc, { color: C.text }]}>• {t}</Text>)}
              </View>
            ) : null}
            {/* Lo que ya juega a vuestro favor contra el jefe de la aventura. */}
            {!wonAdv(g, a.id) && bossPrep(g, a.boss).length ? (
              <View style={{ marginVertical: 6 }}>
                <Text style={st.diaryWho}>Preparativos contra {MONSTERS[a.boss].name}</Text>
                {bossPrep(g, a.boss).map((t, i) => <Text key={i} style={[st.itemDesc, { color: C.text }]}>• {t}</Text>)}
              </View>
            ) : null}
            {/* Quién es quién: cada personaje con el que se ha hablado, una sola vez. */}
            {known(lines).length ? (
              <View style={{ marginVertical: 6 }}>
                <Text style={st.diaryWho}>Personajes conocidos</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {known(lines).map((sp, i) => (
                    <View key={i} style={{ alignItems: 'center', width: 64 }}>
                      <Portrait img={sp.img!} size={44} />
                      <Text style={[st.itemDesc, TYPE.hudText, { textAlign: 'center' }]} numberOfLines={2}>{sp.name}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            {lines.length ? lines.map((d, i) => {
              const sp = d.s === 'hero' ? { name: hero.name, img: hero.img } : speaker(d.s);
              return (
                <View key={i} style={st.diaryRow}>
                  {sp.img ? <Portrait img={sp.img} size={44} /> : <View style={{ width: 44 }} />}
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    {sp.name ? <Text style={st.diaryWho}>{sp.name}</Text> : null}
                    <Text style={[st.itemDesc, { color: C.text }, !sp.name && TYPE.readingItalic]}>{d.t}</Text>
                  </View>
                </View>
              );
            }) : <Text style={st.itemDesc}>Aún no hay nada escrito de esta aventura.</Text>}
          </Panel>
        );
      })}
    </>
  );
}

/** Objeto elegido en la tienda: imagen, nombre y descripción completa antes de comprar o vender (el autor 2026-11-19). */
function ItemRow({ img, name, desc, price, onPress, disabled }: { img: ImgKey; name: string; desc: string; price: string; onPress: () => void; disabled?: boolean }) {
  return (
    // Aunque no se pueda comprar, al tocarlo se lee su descripción.
    <Pressable onPress={onPress} style={({ pressed }) => [st.item, pressed && { backgroundColor: C.panelHi }, disabled && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel={`${name}, ${price}`}>
      <Image source={IMG[img]} style={{ width: 40, height: 40 }} />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={st.itemName}>{name}</Text>
        {desc ? <Text style={st.itemDesc} numberOfLines={2}>{desc}</Text> : null}
      </View>
      <Text style={st.price}>{price}</Text>
    </Pressable>
  );
}

/**
 * Final de una aventura, distinto de la ventana de victoria de cada combate.
 * Primero se deja ver la ilustración (como al llegar a un pueblo) y después
 * el desenlace aparece letra a letra, como la narración del inicio.
 */
export function Victory() {
  const { toTown, game, ending, showEnding, go } = useStore();
  const ins = useSafeAreaInsets();
  // La isla cierra el juego: primero el final elegido a pantalla completa, después su victoria como las demás aventuras
  // y aparte el recorrido de las cinco hasta el fin (sin vuelta al pueblo; el autor 2026-12-22).
  const last = (ending ?? advOf(game!.zone)) === 'isla' ? finaleShown(game!) : undefined;
  const [phase, setPhase] = useState<'final' | 'cronica' | 'recorrido'>(last ? 'final' : 'cronica');
  // Desde el diario se vuelve a ver el final de una aventura ya completada (el autor 2026-11-20).
  const A = ADVS[ending ?? advOf(game!.zone)];
  const team = game!.party.filter(c => !c.dead);
  const text = A.victoryText;
  const done0 = ending || last ? text : `${text}\n\nTodo el grupo llega al menos a nivel ${A.level}.`;
  // Resumen de la aventura (el autor 2026-12-22): lo que hizo cada uno y quién destacó.
  const sum = resumen(game!, A.id);
  const full = sum.length ? `${done0}\n\nLo que hizo el grupo\n${sum.join('\n')}` : done0;
  const [shown, setShown] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (phase !== 'cronica') return;
    const t = setTimeout(() => setShown(true), ARRIVAL_MS);
    return () => clearTimeout(t);
  }, [phase]);
  useEffect(() => {
    if (!shown) return;
    const t = setInterval(() => setN(x => (x >= full.length ? x : x + 1)), 22);
    return () => clearInterval(t);
  }, [shown, full]);
  const done = n >= full.length;
  const tap = () => (!shown ? setShown(true) : setN(full.length));
  const scroll = useRef<ScrollView>(null);
  const hero = game!.party.find(c => c.isHero) ?? game!.party[0];
  if (last && phase === 'final') {
    return (
      <Bg src={IMG[last.img as ImgKey]} dim={0.1} wash entera>
        <View style={{ flex: 1 }} />
        <Dialogue lines={last.lines} hero={{ name: hero.name, img: hero.img }} onDone={() => setPhase('cronica')} />
      </Bg>
    );
  }
  if (last && phase === 'recorrido') {
    return <Recorrido game={game!} finalImg={last.img as ImgKey} onKofi={() => Linking.openURL(KOFI)} onExit={ending ? () => showEnding() : () => go('title')} exitLabel={ending ? 'Volver' : 'Menú principal'} />;
  }
  return (
    <Bg src={IMG[A.victoryImg]} dim={0} wash entera>
      <Pressable style={{ flex: 1 }} onPress={tap} disabled={shown && done} accessibilityLabel={shown ? 'Mostrar todo el texto' : 'Continuar'}>
        <FadeIn style={{ ...st.endTop, paddingTop: ins.top + 12 }} duration={700}>
          <Text {...heading(1)} style={st.endTitle}>¡Victoria!</Text>
          <Text style={st.endKicker}>Aventura completada</Text>
          <Text style={st.endName}>{A.name}</Text>
        </FadeIn>
        <View style={{ flex: 1 }} />
        {shown ? (
          <FadeIn duration={500} style={{ flexShrink: 1, minHeight: 0, padding: 12, paddingBottom: ins.bottom + 16 }}>
            <View style={st.endParty}>
              {team.map(c => (
                <View key={c.id} style={st.endHero}>
                  <Portrait img={c.img} size={44} />
                  <Text style={st.endHeroName} numberOfLines={1}>{c.name.split(' ')[0]}</Text>
                  <Text style={st.endHeroLvl}>{`Nivel ${c.level}`}</Text>
                </View>
              ))}
            </View>
            {/* Texto largo: se desplaza dentro del panel y el botón queda fijo debajo (el autor 2026-11-26). */}
            <Panel style={{ flexShrink: 1, minHeight: 0 }}>
              <ScrollView ref={scroll} style={{ flexShrink: 1 }} onContentSizeChange={() => { if (!done) scroll.current?.scrollToEnd({ animated: false }); }}>
                <T>{full.slice(0, n)}</T>
              </ScrollView>
              {done
                ? last
                  ? <Btn primary label="Continuar" onPress={() => setPhase('recorrido')} style={{ marginTop: 10 }} />
                  : ending
                  ? <Btn label="Volver" onPress={() => showEnding()} style={{ marginTop: 10 }} />
                  : <Btn img={TOWNS[A.town].bg.menu} label={`Volver a ${TOWNS[A.town].name}`} onPress={toTown} style={{ marginTop: 10 }} />
                : <Text style={st.endHint}>Toca para acelerar</Text>}
            </Panel>
          </FadeIn>
        ) : null}
      </Pressable>
    </Bg>
  );
}

export function Defeat() {
  const { game, loadSlot, go } = useStore();
  const ins = useSafeAreaInsets();
  const A = ADVS[advOf(game!.zone)];
  return (
    <Bg src={IMG[A.defeatImg]} dim={0.25} wash entera>
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: 16, paddingBottom: ins.bottom + 20 }}>
        <Panel>
          <T h={2} style={{ textAlign: 'center' }}>Derrota</T>
          <T>{A.defeatText}</T>
          <T>Al volver al último guardado perdéis un 10 % del oro, pero recuperáis todos los PG y el héroe lleva una poción de curación más.</T>
          <Btn label="Cargar el último guardado" onPress={() => loadSlot(game!.slot)} style={{ marginTop: 10 }} />
          <Btn label="Menú principal" onPress={() => go('title')} />
        </Panel>
      </View>
    </Bg>
  );
}

/**
 * Escritorio: dos columnas (a y c a la izquierda, b a la derecha). En móvil, a, b y c una tras otra, como siempre.
 */
const TONO: Record<string, string | undefined> = { tienda: P.rojo, templo: P.azul, posada: P.verde, diario: P.ciruela, puerta: P.turquesa, galeria: P.piedra };
const WIDE: string[] = ['tienda', 'posada', 'galeria'];

function Cols({ on, a, b, c }: { on: boolean; a: React.ReactNode; b: React.ReactNode; c: React.ReactNode }) {
  if (!on) return <>{a}{b}{c}</>;
  return (
    <View style={{ flexDirection: 'row', gap: 24 }}>
      <View style={{ flex: 1 }}>{a}{c}</View>
      <View style={{ flex: 1 }}>{b}</View>
    </View>
  );
}

const st = StyleSheet.create({
  placeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  arrival: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: '22%' },
  arrivalBox: { marginHorizontal: 16, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, paddingHorizontal: 22, paddingVertical: 12, borderWidth: 1, borderColor: C.gold },
  arrivalTxt: { ...TYPE.chapter, color: C.goldHi, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 6 },
  endTop: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
  endKicker: { ...TYPE.chapterKicker, color: C.goldHi, marginTop: 4, textShadowColor: '#000', textShadowRadius: 4 },
  endTitle: { ...TYPE.ending, color: C.goldHi, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 6 },
  endName: { ...TYPE.modalTitle, color: C.text, textAlign: 'center', marginTop: 2 },
  endHint: { ...TYPE.hint, color: C.textDim, textAlign: 'right', marginTop: 6 },
  endParty: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginBottom: 8, gap: 6 },
  endHero: { alignItems: 'center', width: 64, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 8, paddingVertical: 6 },
  endHeroName: { ...TYPE.captionEmphasis, color: C.text, marginTop: 3 },
  endHeroLvl: { ...TYPE.hudText, color: C.goldHi },
  full: { ...TYPE.bodyEmphasis, color: '#e8796b', marginBottom: 6 },
  escort: { borderTopWidth: 1, borderColor: C.border, marginTop: 6, paddingTop: 4 },
  faceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, backgroundColor: 'rgba(0,0,0,0.6)' },
  diaryRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#3a2e22' },
  diaryWho: { ...TYPE.readingEmphasis, color: C.goldHi },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { ...TYPE.screenTitle, color: C.goldHi, flexShrink: 1 },
  gold: { ...TYPE.statValue, color: C.gold },
  goldDelta: { ...TYPE.bodyEmphasis, position: 'absolute', right: 0, top: 0, textShadowColor: '#000', textShadowRadius: 4 },
  note: { ...TYPE.subtitle, color: C.goldHi, textAlign: 'center', marginBottom: 6, backgroundColor: 'rgba(0,0,0,0.6)', padding: 6, borderRadius: 6 },
  h: { ...TYPE.sectionTitle, color: C.gold, marginTop: 8, marginBottom: 4 },
  partyRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 },
  who: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.gold, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, margin: 2, minHeight: 36 },
  whoOn: { backgroundColor: C.gold },
  whoTxt: { ...TYPE.readingEmphasis, color: C.goldHi },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#3a2e22', minHeight: 52 },
  itemName: { ...TYPE.bodyEmphasis, color: C.text },
  itemDesc: { ...TYPE.reading, color: C.textDim },
  newsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: 'rgba(0,0,0,0.3)', borderLeftWidth: 2, borderColor: C.border, borderRadius: 4, paddingVertical: 8, paddingHorizontal: 10, marginBottom: 6 },
  newsTrip: { borderColor: C.gold, backgroundColor: 'rgba(184,137,74,0.14)' },
  newsTxt: { ...TYPE.body, flex: 1, color: C.text },
  newsTripTxt: { ...TYPE.inlineEmphasis, color: C.goldHi },
  price: { ...TYPE.bodyEmphasis, color: C.gold, marginLeft: 6 },
  confirm: { paddingVertical: 8, borderBottomWidth: 1, borderColor: '#3a2e22', gap: 6 },
});

/** Oro del grupo: al cambiar, la cifra se ilumina y flota lo ganado o gastado. */
function GoldCount({ n }: { n: number }) {
  const prev = useRef(n);
  const v = useRef(new Animated.Value(1)).current;
  const [delta, setDelta] = useState<{ d: number; k: number }>();
  useEffect(() => {
    const d = n - prev.current;
    prev.current = n;
    if (!d || !fxOn()) return;
    setDelta(x => ({ d, k: (x?.k ?? 0) + 1 }));
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 900, easing: EASE.out, useNativeDriver: true }).start();
    const t = setTimeout(() => setDelta(undefined), 950);
    return () => clearTimeout(t);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const gain = (delta?.d ?? 0) > 0;
  return (
    <View>
      <Animated.Text style={[st.gold, { transform: [{ scale: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [1, 1.18, 1] }) }] }]}>{n} po</Animated.Text>
      {delta ? (
        <Animated.Text pointerEvents="none" style={[st.goldDelta, { color: gain ? '#ffe08a' : '#e8796b',
          opacity: v.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, gain ? -18 : 14] }) }] }]}>{gain ? '+' : '−'}{Math.abs(delta.d)}</Animated.Text>
      ) : null}
    </View>
  );
}

