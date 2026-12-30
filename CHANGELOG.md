# Historial de cambios destacados

Este documento resume hitos funcionales comprobados en el código y en las PR recientes. **No sustituye las notas de versión de cada APK**, cuyo número depende de la ejecución de GitHub Actions.

## 29 de diciembre de 2026 — Terreno y clima en combate

- Cada combate enseña su terreno (normal, angosto, resbaladizo o con humo) en una ficha al empezar y en una placa junto a la línea de combate, que se puede consultar en cualquier momento.
- Las zonas exteriores tienen clima la mitad de los combates (lluvia intensa, nevada intensa, viento fuerte o niebla), con los efectos ambientales del SRD 5.2.1 y una animación detrás de las cartas. Los interiores no tienen clima.
- El clima se dibuja con shaders en la GPU: React Native Skia en Android y WebGL en la web.

## 23 de diciembre de 2026 — Presentación renovada

- La página de presentación (`web/index.html`) anuncia las cinco aventuras, con cifras del juego, cuatro bloques de rasgos (mazmorras, combate por zonas con cuatro personajes, grupo con carta y ficha, pueblos) y capturas nuevas del juego actual con las tipografías Marcellus SC y Barlow Semi Condensed.

## 17 de diciembre de 2026 — Fin del juego

- El final elegido de la isla se ve a pantalla completa con su diálogo (`finaleShown`), después la crónica y una pantalla de fin con enlace a Ko-fi. La partida termina: al cargarla solo se ve el final (`gameOver`).

## 16 de diciembre de 2026 — Quinta aventura: el final

- Robo de los trofeos al viajar a Puertosal tras la Tumba (`rob` en `src/engine/isla.ts`); vuelven con la Esquirla de Hondaroca al terminar (`giveBack`).
- Charlas con Nerea en Puertosal (`nereaNext`); oírla tras las tres zonas da `nerea_confianza`.
- Escenas finales `c4_fin_morvan` y `c4_fin_aldamar` tras la guardiana; la victoria llega al elegir el destino de Aldamar. Final C con `c3_inscripciones | nerea_confianza` (`reached` admite «a | b»).
- Crónica de las cinco aventuras en la pantalla de victoria (`chronicle`).

## 16 de diciembre de 2026 — Quinta aventura: arpón, niebla y mareas

- Acción `harpoon` de Calixta (tridente y red): salvación de Destreza; arrastra a la vanguardia y apresa. La hidra pasa a `HUGE`.
- Niebla en `c1` (`FOG_ZONES` en `dungeon.ts`): una casilla de visión menos.
- Elementos `marea` y `laguna` con `cambia: 'descanso'` (`restElems` en `elementos.ts`, llamado desde `doRest`): `c1_x01`, `c2_x01`, `c3_x01`.
- Temblor suave del mapa al llegar a `c3` y `c4` (`TREMOR_ZONES` en `Explore.tsx`), solo con los efectos completos.

## 16 de diciembre de 2026 — Quinta aventura: la guardiana, el ritual y la ola

- La hidra (`Hydra`, jefe en `BOSS_MONS`): cabezas según el grupo y las marcas (`islaPrep`), pérdida con 25 de daño en un turno (`hydraCut`) y crecimiento salvo fuego (`hydraGrow`, tope de 8). `c4_llama` hace que los golpes del grupo cuenten como fuego.
- Rituales (`Unit.ritual`): Morvan a mitad de la hidra y la saga de `c4_e04`; se cortan como la concentración. Morvan se rinde a 0 PG.
- La ola anunciada (`Combat.waves`, `waveRound`): `c2_e03`, `c2_e07`, la zona 3 y el final tras el ritual.
- Objetivos de `c1_e04`, `c2_e07` y `c3_e04`. Frases de cornisa y espalda de la isla (`SITE_LINE`, ahora por `AdvId`). El bot de `niveles.test.ts` juega la isla (`ONLY=isla`).

## 16 de diciembre de 2026 — Quinta aventura: la isla errante (primera parte)

- `src/data/isla.json` (zonas `c1`–`c4`, prefijo `c`), aventura `isla` y pueblo `puertosal` en `src/engine/aventuras.ts`; planos pintados en `src/data/plano.json`.
- `Adv.veterans`: en la isla se sale con dos veteranos elegidos en el pueblo, que no se vuelven al unirse Calixta (`leaveFor` en `src/store.ts`, `allyCap` en `src/engine/posada.ts`).
- Criaturas del SRD 5.2.1 nuevas en `src/data/srd.ts` (pirata, capitán pirata, merrow, cangrejo gigante, guerrero sahuagin, pulpo gigante, pteranodon, lagarto gigante, enjambre de serpientes venenosas, plesiosaurio, saga de los mares, elemental de agua, ghast, hidra) y Morvan (sacerdote). Objetos: tridente (Derribar), anillo de protección, escudo +1, brazales de defensa y perla de poder.

## 5 de diciembre de 2026 — Dificultad medida con el bot prudente

- `niveles.test.ts` usa por defecto un bot prudente (`TOWN.low` 0,7 y `TOWN.calm`: vuelve al pueblo al 70 % de PG y no abre peleas opcionales de las escenas); `ESTATICO=1` recupera el de antes y `SEMILLA` cambia las semillas. Bárbaro y brujo ya llevan escolta.
- Objetivo (victorias de 80): Hondaroca 30, Corazón 30, Montaña 35, Tumba 25. Retoques: `z2_e02` (arañas pequeñas) y `z2_e04` (esbirros) en Hondaroca; `b2_e01`, `b2_e05` (jabalíes), `b2_e06` (lobo) y `b2_e03` (arañas pequeñas) en Corazón, con sus PX declarados intactos.

## 3 de diciembre de 2026 — Dados marcados

- `lootMark()` en `src/engine/combat.ts`: tras cada victoria, d20 de botín; con 18+ o 3- se guarda en `Game.marked` (2 como mucho).
- Alto: tras un ataque fallado del grupo, la franja de repetición ofrece cambiar el d20 por él (`useMarked`). Bajo: acción libre «Dado marcado» sobre un enemigo (`Unit.doomed`), que fija su próximo ataque o salvación.

## 2 de diciembre de 2026 — Interfaz renovada y letra Atkinson

- Sistema de diseño común (`FRAME` y `tintTone` en `src/theme.ts`, `FramePlate` y `PanelFrame` en `src/ui/kit.tsx`): esquina cortada y filo fino; oro solo para la acción principal.
- Pantalla principal con «Continuar aventura», confirmaciones con «Seguir jugando» primero, resumen «La última vez…» y exploración con cabecera compacta y fichas pequeñas del grupo.
- Ficha, habilidades e inventario rediseñados; la carta ampliada cambia de personaje con botones de retrato.
- `F.rules` y `F.rulesBold` pasan de Inter a Atkinson Hyperlegible Next (pesos 400 y 600, OFL).

## 1 de diciembre de 2026 — Combate táctico por posiciones

- `adjacent()` en `src/engine/combat.ts`: regla única de «estar al lado» entre bandos (vanguardia con vanguardia, retaguardia con la espalda, cornisa con cornisa, flanco con el del extremo de cada fila). La usan los ataques de oportunidad (`oppFoe`), la desventaja al disparar (`engaged`), el Ataque furtivo, las tácticas de manada y el flanqueo.
- Arreglos: volver del flanco o bajar de la cornisa con un enemigo al lado ya provoca ataque de oportunidad; el Ataque furtivo y las tácticas de manada ya no cuentan a un aliado de la cornisa o de un flanco como si estuviera junto al objetivo; Hendir desde el flanco ya no salta a enemigos que no están a tu lado.
- `tacticBonus()`: flanqueo (+2 cuerpo a cuerpo desde un flanco contra quien tiene también al lado a un aliado de la vanguardia) y altura (+2 a distancia desde la cornisa contra los de abajo, si nadie te tiene encima). No se acumulan; el flanqueo vale para los dos bandos y la altura solo para el grupo (dada a los tiradores enemigos de la cornisa, Hondaroca se volvía mucho más difícil). Salen en la probabilidad y en el registro.
- Proteger (acción, desde la vanguardia, con la reacción libre): desventaja al primer ataque contra un aliado de la retaguardia hasta el siguiente turno.
- Movimiento: de la retaguardia al flanco hay que Correr (gasta también la acción); Acción astuta del pícaro de nivel 2 (Correr y Destrabarse con la adicional). Cornisa con sitio para dos y CD 15 con suelo resbaladizo.
- IA: goblins y manadas sin hueco delante rodean al grupo hasta la espalda (un turno corriendo, anunciado); tiradores goblin y sectarios atrapados en la vanguardia suben a la cornisa; los oportunistas van a por quien está solo en un flanco.
- `moveInfo()` y franja de MOVER en `Combat.tsx`: coste, lo que se gana, probabilidad de trepar y aviso de ataque de oportunidad de cada zona.
- Estudio `src/engine/estrategias.test.ts` (`ESTRATEGIAS=1`): cinco estrategias del grupo con 1 a 4 personajes en cada zona de las cuatro aventuras.

## 1 de diciembre de 2026 — Reglas de ataque por posición

- Cuerpo a cuerpo solo se alcanza a quien está al lado, en los dos sentidos. Desde un flanco, un personaje pega solo al enemigo del extremo de cada fila de ese lado (`validTargets` usa `seesFlank`, igual que los enemigos); antes alcanzaba a toda la retaguardia enemiga.
- Monstruos con alcance (SRD: 3 m): al flanco llegan desde el extremo y el siguiente (`seesFlank` con `n = 2`); antes llegaban desde cualquier puesto.
- Se mantiene la ventaja enemiga contra quien va solo en un flanco (regla de la casa). Explicado en «Cómo funciona», en la ayuda de «Ir al flanco» y en el tutorial.

## 30 de noviembre de 2026 — Refinamiento visual del combate

- `src/theme.ts`: sistema visual común (`UI`: radios, márgenes, líneas, superficies, tinta y colores con significado; `HP_STOPS` de la barra de vida; `BTN_TONE` de los botones del combate).
- Botones del combate (`Btn` con `combatTone`): placa dibujada con degradado oscuro de su color, filo fino, relieve suave y grano de cuero; Inter en minúsculas; icono por tipo de acción y símbolo del coste a la derecha (`corner`); dorado solo al elegir.
- Cartas: nombres mayores (en dos líneas si hace falta), PG «actual/máximo» en Inter, barra de vida con color progresivo y latido por debajo de un cuarto, halo exterior que respira en el turno y contorno animado en los objetivos.
- Cabecera más baja con retratos animados; rótulos de formación centrados con líneas finas; sin pistas fijas de cornisa y flanco; franja del turno con recursos en píldoras; avisos breves (`ToastPill`); en la web el ☰ se oculta en combate y sus opciones pasan al menú ⋮. En móvil apaisado la franja va en la columna de botones.
- Sin cambios en reglas ni equilibrio.

## 30 de noviembre de 2026 — Interfaz de combate rediseñada

- `src/screens/Combat.tsx`: cuatro bloques en vertical. Cabecera compacta (asalto, iniciativa y menú ⋮ con huir, registro, ayuda, ajustes y el botón de desarrollador), campo de batalla unificado (enemigos arriba, línea de combate y grupo abajo, con rótulos horizontales al lado de las cartas si caben), franja del turno (`combat-info`: nombre, recursos que se tocan para leerlos, objetivo y último suceso, que despliega el registro) y panel de acciones.
- **Mover**: un solo botón sustituye a «Ir atrás», «Ir al flanco», «Trepar»… Ilumina las zonas a las que lleva cada acción de movimiento del motor y se toca una. La cornisa y los flancos vacíos no ocupan sitio: aparecen encima del campo al mover o cuando el tutorial los explica. Las cartas que cambian de zona se deslizan desde su sitio anterior.
- Selección de objetivo sobre las cartas con la probabilidad del motor (`preview`), coloreada con ventaja o desventaja; contorno verde para curar y azul para otras ayudas (`Card` con `support` y `tagColor`).
- Sin cambios en las reglas ni en el equilibrio: el motor solo exporta `HEALS`.

## 30 de noviembre de 2026 — Cornisa y flanco, zonas libres

- **Cornisa** (`Unit.ledge` en `src/engine/combat.ts`): en todos los combates salvo en salas angostas. Se trepa desde cualquier fila con Atletismo CD 12 (movimiento). Arriba hay media cobertura contra los ataques de abajo, no se pega cuerpo a cuerpo (salvo a quien también esté arriba) ni se protege a nadie. Los enemigos cuerpo a cuerpo sin nadie a quien llegar abajo trepan con la misma prueba y bajan cuando el grupo deja la cornisa. El aliento de Vharzûl también la barre. Los tiradores del sitio especial siguen saliendo allí.
- **Flanco**: siempre disponible, desde cualquier fila. Alcanza cuerpo a cuerpo a la retaguardia enemiga (y a la pieza, si la hay), o de costado a su vanguardia si detrás no queda nadie; solo en el flanco, los enemigos le atacan con ventaja y los de su retaguardia se vuelven contra él. Ya no se vuelve solo cuando se rompe la pieza.
- Flanco izquierdo y derecho (`flankAt`, `seesFlank`): cuerpo a cuerpo solo alcanza a quien está en un flanco el enemigo del extremo de ese lado en cada fila; a distancia, todos.
- En combate, vacías se ven como franjas (la cornisa encima de los enemigos y un flanco a cada lado) y se tocan para ir allí. El tutorial del combate explica las dos zonas. El bot del estudio de niveles las usa con `ZONAS=1`.

## 28 de noviembre de 2026 — Presentación en la raíz

- La página de presentación pasa a la raíz de la web y el juego a `/jugar/`. Las partidas guardadas se conservan (van por dominio). `/presentacion/` redirige a la raíz; la app instalada desde el navegador abre el juego.

## 27 de noviembre de 2026 — Página de presentación

- **Presentación** (`web/presentacion/`): una sola página en `/presentacion/` con portada, qué es el juego, capturas del móvil y del modo escritorio, las cuatro aventuras sin destripar nada y accesos grandes a Jugar, Discord y GitHub. El juego sigue en la raíz.

## 27 de noviembre de 2026 — Nueva versión: mejoras y mecánicas nuevas

- **Escenas** (`src/engine/escenas.ts`): habilidades del SRD con competencia, Pericia y Ayudar; vías de clase y de especie; Mente táctica; escenas con margen (dos intentos, el segundo con desventaja).
- **Descanso corto** (`src/engine/rules.ts`): se eligen los dados de golpe de cada personaje; Recuperación arcana del mago.
- **Jefes** (`src/engine/combat.ts`): aviso del golpe grande, cambio a mitad de PG y preparativos de la aventura (`bossPrep`) en los cuatro. La carta enseña cómo se comporta cada familia.
- **Sorpresa y estudio** (`src/engine/sorpresa.ts`): acercarse con Sigilo de grupo o estudiar al enemigo antes de luchar.
- **Tumba**: Dividirse del pudin y la gelatina, maldición y mirada espantosa de la momia, forma corrosiva del pudin, mirada petrificadora del basilisco y pepino azul que devuelve la carne.
- **Combate**: ataque de oportunidad y Destrabarse (sin +2 a la CA), poner a salvo, agarrar (solo impide cambiar de fila o huir), Vigilar, moral en grupos con jefe, rasgo de la sala (angosto, resbaladizo, humo), el ruido (el vecino acude en el asalto 5, avisado en el 4), la pieza y «Proteged a» (`src/data/objetivos.ts`).
- **Maestrías** Hendir, Rozar, Mella y Ralentizar; gran hacha, mandoble y alabarda. **Rasgos**: Ataque temerario, Puntería firme, Golpe astuto y Expulsar muertos vivientes.
- **El flanco** (`src/data/objetivos.ts`, `startPiece` en `src/engine/combat.ts`): ocho objetos rompibles, uno cada dos zonas, en una columna aparte a la izquierda o a la derecha. Se activan en el asalto 3 (la catapulta, desde el 2 y cada asalto) o cuando un enemigo corre a usarlos. «Ir al flanco» (movimiento, con ataque de oportunidad salvo Destrabarse) deja golpearlos cuerpo a cuerpo. CA y PG de la tabla de objetos del SRD; efectos de sus trampas.
- **Modo desafío**, Piedra de la suerte y Botas élficas en cofres secretos, oro por los PX por encima del tope, bestiario y tesoros en la galería, y rumores entre aventuras (`src/data/hilo.ts`).

## 26 de noviembre de 2026 — Puntos 22 a 26

- **Finales** (`Victory` en `src/screens/Town.tsx`): el texto va en un panel con desplazamiento y el botón de volver queda fijo debajo. Vuelven los finales largos de Hondaroca (sin el aprendiz ni el escribiente) y de El Corazón Hueco. La música de victoria espera a que se abra el cuadro de Victoria.
- **Claro maldito** (`plano.json`, zona `b4`): el pasillo que iba de la Garganta de raíces a la Cámara del descanso se saltaba a Brezna. Ahora une las dos mitades de la Garganta y el orden es fijo: abuela, bruja, Corazón y Raíz silenciosa (`claro-maldito.test.ts`).
- **Compañeros**: retrato junto a cada botón al elegir quién os acompaña y en la posada.
- **Montaña**: el narrador presenta a Eldran Barbanieve, y «Buscaremos la verdad en la cumbre».

## 26 de noviembre de 2026 — Más anotaciones

- **Música** (`src/sonido.ts`): «Ancient Menace» en todas las batallas salvo las de jefe (sustituye a `mus_combate_tumba`), música de victoria que suena una vez en el cuadro de Victoria y música de derrota.
- **Mapa**: las espadas de un combate ganado van en la casilla donde estaba el grupo (`wonAt`), y por casillas ya vistas se anda algo más despacio (130 ms por paso). El zoom máximo sube de 2,2 a 2,6.
- **Combate**: el botón de un ataque lleva la etiqueta «Desventaja» o «Ventaja» cuando afecta a todos los objetivos, con una explicación la primera vez que se dispara con un enemigo encima. La carta ampliada usa casi todo el ancho.
- **Web**: un único menú (`web/main.tsx`) con pantalla completa, ajustes, atajos de teclado y volver al menú. Desaparecen las ruedas de ajustes de cada pantalla.
- **Aventuras**: 26 descripciones de sala que destripaban cofres o enemigos, reescritas sin tocar las pistas de ambiente.

## 26 de noviembre de 2026 — Efectos de los packs CC0

- **Animaciones por fotogramas** (`src/ui/Destello.tsx`): magia según el tipo de daño, curación y críticos sobre la carta, del «RPG VFX Pack» de System G6 (CC0). Solo con los efectos visuales completos.
- **Sonidos** del «RPG Sound Pack» de artisticdude (CC0): desenvainar al empezar el combate, voz de cada criatura (espectros, gigantes, lobos, bestias, limos, bichos), mordiscos de los bichos pequeños y un conjuro para la magia sin sonido propio.

## 25 de noviembre de 2026 — Morir de verdad

- **Salvaciones fuera del combate** (`src/engine/muerte.ts`): al acabar el combate los caídos ya no quedan estables solos. En el mapa tiran una salvación por casilla hasta estabilizarse, levantarse con un 20 o morir. Aviso con sus éxitos y fallos, botón **Estabilizar** (Medicina CD 10 de un compañero) o poción desde la ficha.
- **Jefes**: un tercio de las veces rematan cuerpo a cuerpo a un caído que tienen delante (crítico automático del SRD: dos fallos).

## 25 de noviembre de 2026 — Nuevas modificaciones

- **Fondos**: todas las pantallas con ilustración (salvo crear héroe) usan en escritorio la misma imagen desenfocada a los lados (`Bg` con `wash`), y la ilustración se ancla arriba para que no se corten caras ni cabezas.
- **Escritorio**: Ajustes, información de la zona, ayuda del combate y ventanas de partidas con un ancho máximo de 560 px; el pueblo, más ancho.
- **Cómo funciona** (`src/ui/ComoFunciona.tsx`): temas plegables con resumen, puntos cortos con resaltes y capturas numeradas del mapa y del combate.
- **Victoria** (`src/ui/victoria.ts`): banda por subida de nivel con los PG aparte, novedades con nombre y descripción, y resumen discreto de PX, botín y nivel máximo.
- **Ficha de objeto común** (`src/ui/FichaObjeto.tsx`) en inventario, tienda, baúl y cofres.
- **Hongo chillón**: su primer grito trae una rata o un lagarto al empezar el asalto siguiente, también con el grupo pequeño.
- **Mapa**: el icono de cada combate sale del grupo ya ajustado (`firstFoe`). Las decisiones que revelan algo ya descubierto lo dicen.

## 24 y 25 de noviembre de 2026 — La web en modo escritorio

- **Modo escritorio** (`src/ui/escritorio.ts`): en la web, con la ventana apaisada y al menos 900 px de ancho, la interfaz va en una columna centrada de 520 a 600 px y las ilustraciones verticales se funden a negro con grano por los lados. En escenas y decisiones, los lados muestran la misma ilustración estirada y desenfocada (`Bg` con `wash`). En Android y en móviles no cambia nada.
- Crear héroe, pueblo, tienda y posada en dos columnas; galería con seis miniaturas por fila; registro del combate como panel lateral; avisos e iniciativa más estrechos; barras de desplazamiento oscuras.
- **Combate**: botones abajo, del ancho de las cajas del campo, y **atajos de teclado** (`src/ui/teclado.web.ts`): 1-9 usan las acciones de la categoría abierta y Esc cancela.
- **Mapa**: empieza más ampliado y la rueda del ratón acerca y aleja (`src/ui/rueda.web.ts`).
- El sonido del golpe, el crítico y la curación espera a que se vea la tirada (`revealMs` en `src/ui/ritmos.ts`). El cuadro de Victoria ya no lleva rayos de luz.

## 24 de noviembre de 2026 — Modo desarrollador por casillas

- En Ajustes, con el modo desarrollador activado, cada ayuda tiene su interruptor: mapa entero, teletransporte, superar obstáculos, superar pruebas, ganar combate, oro infinito, viajar a cualquier pueblo, subir al nivel de la aventura y empezar la aventura de cero. Se guardan en el dispositivo y, sin tocar, están todas encendidas.

## 23 de noviembre de 2026 — Copias de partida, decorados y música

- **Copias de seguridad** (`src/engine/copia.ts`): cada archivo se exporta (Compartir en Android, archivo en la web) y se restaura en un archivo vacío, con aviso si la copia es de una versión más nueva.
- **Comparar equipo**: al comprar, mirar o repartir un objeto se ve la CA con y sin él, o el ataque y el daño medio frente al arma que lleva.
- Los estados de las cartas dicen cuánto duran o cómo se pasan. El **diario** muestra los personajes conocidos y, en Hondaroca, los preparativos contra Maese Orvane.
- **96 decorados nuevos** en los mapas de las cuatro aventuras, sacados de lo que cuentan salas, diálogos y escenas, sin cortar el paso.
- **Mapa**: al entrar por primera vez en una sala sale su descripción; tocando su nombre se vuelve a leer. La caja de información crece con su contenido.
- **Combate**: primero se ve el dado, después embiste la carta y al final bajan los PG; el registro sigue al dado. Botones con etiquetas de dos líneas en vez de cortarse.
- Música nueva para el bosque y música propia para la montaña (`mus_montana`).

## 21 y 22 de noviembre de 2026 — Narrativas revisadas de las cuatro aventuras

- Textos revisados a mano de Hondaroca, El Corazón Hueco, El Invierno del Dragón y La Tumba de los Reyes Serpiente: introducciones, salas, diálogos, escenas, charlas y finales, fieles a la historia original y sin presuponer salas ni decisiones opcionales.

## 19 y 20 de noviembre de 2026 — Fichas del SRD, consumibles y pulido

- **Fichas de enemigos** revisadas contra el SRD 5.2.1 (kobold, cría de dragón blanco, mefit de hielo, lobo invernal, espectro, dríade, bruja verde, necrófago y otros). Las adaptaciones hechas a propósito (jefes, basilisco, constrictora, oso lechuza, hongo chillón) se mantienen.
- **Consumibles del SRD** en cofres y tiendas: pociones de velocidad, heroísmo, crecimiento, fuerza de gigante y resistencia, elixir de salud, veneno básico, frasco de aceite, polvo de desaparición y pergaminos de conjuro, con iconos propios.
- Las tiendas solo venden remedios (antídoto, resistencias, agua bendita, espejo) donde algún enemigo trae esa amenaza (`src/engine/botin.ts`).
- Diario con botón para volver a ver el final de cada aventura; sin ataque automático; aviso al terminar el turno sin gastar nada; PNJ visibles mientras se habla con ellos; combate en vertical más despejado.

## 19 de noviembre de 2026 — Enemigos con carácter, primera partida guiada y pistas

- **IA enemiga por familias** (`decide` y `chooseTarget` en `combat.ts`): goblins sin su jefe (`leaderDown`) huyen a la mitad de PG; no muertos con presa fija (`Unit.prey`); sectarios contra quien hirió a su líder (`isLeader`); lanzadores que se retiran si alguien les cubre.
- **Sin enemigos parados por error**: un cuerpo a cuerpo detrás con la fila llena cambia el sitio con un tirador (`Plan.swap`); si no puede, espera y se anota. `rowSpace` limita a 3 por fila a los enemigos.
- **Consejos de la primera partida** (`guia.ts`, `Game.guide`): mover, trampa, escena y descanso, una vez cada uno y solo en Hondaroca.
- **Tutorial de combate** (`ui/tutorial.ts`): en el primer combate ilumina turnos, presupuesto del turno, enemigos, acciones, fijos y terminar turno; luego filas, objetivo y vida baja (poción o huida). Se guarda en `Game.guide` (una vez por partida) y se puede omitir con confirmación.
- **Cadena de pistas en Hondaroca**: el diálogo `z3_d09` pone la marca `pista_agua` (campo `flag` en diálogos), que abre una vía en `z4_p01`; cerrar las compuertas (`z4_compuertas`) quita un Escudo a Orvane. `bossPrep` lo anuncia antes del jefe, junto al ritual cortado.
- **Comentarios de compañeros** (`data/comentarios.ts`): opciones de escena con `tone` (piedad, dureza, codicia) y frases por lugar de su propia aventura.
- **Lint** sin errores y en la validación de PR.

## 19 de noviembre de 2026 — Objetos legibles, combate más claro y aviso legal

- **Objetos**: tocar cualquier objeto enseña su descripción: tienda (también lo que no se puede pagar), venta, baúl, inventario y objetos ganados en cofres y escenas (los eventos `msg` llevan el id del objeto en `items`).
- **Combate**: la probabilidad de acierto va arriba del cuadro de explicación, destacada; las armas se explican por apartados (`MASTERY_HELP`).
- **Cartas**: tocar la carta ampliada abre su arte a pantalla completa; la ficha, con «Ver ficha» o deslizando.
- **Mapa**: paredes oscurecidas (`wallDim`) en la tumba falsa y la tumba superior.
- **Aviso legal** de Dungeons & Dragons y Wizards of the Coast en el README, NOTICE, la pantalla de inicio y Créditos. README y notas de la APK recomiendan jugar desde la web.

## 18 de noviembre de 2026 — Dracónido, tiefling, brujo y bárbaro elegible

- **Especies** (`SPECIES`): dracónido y tiefling, según el SRD 5.2.1. El linaje del dracónido sale del color de su retrato (`DRACONIC`): aliento de 1d10 (2d10 a nivel 5) sobre una fila enemiga, tantos usos como su competencia, y resistencia a ese daño. El tiefling tiene legado infernal fijo: resistencia al fuego, Descarga de fuego con Carisma y Reprensión infernal automática una vez por descanso largo desde nivel 3. Los usos van en `Char.racial`.
- **Brujo** (patrón infernal): magia del pacto (`slotsAt`) con espacios del mismo nivel que se recuperan en el descanso corto, Descarga sobrenatural (+Carisma desde nivel 2, dos rayos a nivel 5), Maleficio con concentración, Armadura de sombras (CA 13 + Destreza), Astucia mágica tras un combate, Bendición del oscuro y los conjuros del infernal.
- **Bárbaro** elegible como héroe; en la montaña, Vurka cede su sitio al suplente.
- 24 retratos nuevos con la cara centrada para las miniaturas.
- 20 retratos más del otro sexo (`hero_*_b`) para dracónidos, tieflings y brujos, y corregido el sexo de los cuatro dracónidos varones en `baseSex`.
- **Aliados sin repetir**: Kallux (brujo tiefling) sustituye al Hermano Ismerel, Ghaldra (guerrera dracónida de plata) a Syrael e Iskarra (bárbara dracónida de latón) a la Hermana Yara; Teodor pasa a brujo. Cada clase tiene dos aliados. Las aliadas dracónidas tienen su propio linaje (`draconic`).
- **Vurka, orca** (especie `orc`, solo para ella): Aguante incansable y Descarga de adrenalina del SRD 5.2.1. La visión en la oscuridad no está modelada, como en las demás especies.

## 17 de noviembre de 2026 — Cuarta aventura: La Tumba de los Reyes Serpiente

- Basada en *Tomb of the Serpent Kings*, de Skerples (CC BY-NC-SA). Se abre al vencer a Vharzûl; pueblo de **Arenaroja** y zonas `s1`-`s4` (tumba falsa, tumba superior, salas del sacrificio y madrigueras) hasta el hechicero **Xiximanter**. Se llega al jefe con **nivel 5**.
- Criaturas del SRD 5.2.1: momia, gelatina ocre, pudin negro, basilisco, íncubo, goblins de hongo y guardián cobra. El espejo de acero ayuda contra el basilisco y el hongo chillón atrae a otro enemigo.
- Aliados en la posada de Arenaroja, con sus charlas. Música de demostración (`mus_arenaroja`, `mus_tumba`, `mus_combate_tumba`) mientras se busca la definitiva.
- **Modo desarrollador**: botón «Superar» en obstáculos y salidas cerradas, y al viajar a un pueblo el grupo queda como llegaría jugando (nivel, compañeros y equipo mágico).

## 17 de noviembre de 2026 — Niveles más bajos: 2, 3 y 4

- **Nivel objetivo por aventura** (`ADVS[].level`): 2 en Hondaroca, 3 en el bosque y 4 en la montaña. Dentro de la aventura nadie lo pasa (los PX de más se pierden, `gainXp`) y, al entrar en la sala del jefe, quien no lo tenga sube a él. También es el mínimo al terminarla (antes 3, 5 y 6).
- **Más PX por combate** (`xpScale`): ×2 en Hondaroca y el bosque, ×3 en la montaña. Nivel 2 al acabar la zona 1 de Hondaroca, nivel 3 en la zona 3 del bosque y nivel 4 en la zona 2 de la montaña.
- **Enemigos**: en el bosque, oso pardo en vez del oso lechuza (b2_e06) y serpiente constrictora gigante en vez del montículo andante (b3_e04); las dos arañas del nido de seda ya no se refuerzan entre sí. En la montaña, sin acompañante el oso pardo de m2_e05, el ogro de m3_e05 y el lobo invernal de m4_e02. Vharzûl baja a 75 PG, ataques +6 y aliento 5d8 CD 14, y su escolta pierde la cría de dragón blanco.
- Estudio con el bot: `NIVELES=1 N=10 npx jest niveles --runInBand`.

## 17 de noviembre de 2026 — Imágenes definitivas de los elementos dinámicos

- Incorporadas las 11 imágenes de escombros, puerta, verja, palanca y barrera (`din_<tipo>_<estado>.webp`). Sustituyen a los marcadores provisionales; los estados sin imagen siguen con el suyo.
- La conversión (`scripts/convertir-dinamicos.py`) no recorta ni recentra, para que los estados de un elemento conserven el mismo encuadre.

## 17 de noviembre de 2026 — Elementos dinámicos en los mapas

- **Sistema genérico** (`src/engine/elementos.ts`): elementos con estados que cambian por escenas, mecanismos o acontecimientos y que de verdad abren o cierran el paso. Se guardan con la partida; las partidas anteriores que ya habían pasado por esas casillas los encuentran abiertos.
- **Ejemplos jugables**: derrumbe en la galería de las poleas (z1, prueba de Fuerza), puerta de las cenizas (z3, cerrojo y empujón), contrapeso que alza y baja la verja de las válvulas (m3) y sello que se apaga al vencer a los devotos de la cámara de estudio (z4).
- Marcadores provisionales con transición suave (respetan «Efectos visuales»). Imágenes definitivas pendientes: `docs/arte/elementos-dinamicos-pendientes.md`.

## 16 de noviembre de 2026 — Efectos visuales y animaciones

- **Lenguaje común de animación** en `src/ui/movimiento.ts`: duraciones, curvas y nivel de efectos (completos, reducidos o mínimos) con ajuste persistente y respeto a «reducir movimiento» del sistema.
- **Combate**: tajos, chispas y destello en los golpes físicos; críticos con doble tajo dorado; sacudida mayor con golpes fuertes; «Fallo» y esquiva al fallar; peso en la embestida y estela en flechas y conjuros; efectos propios para ácido, veneno, necrótico, psíquico y trueno.
- **Cartas**: halo del turno, elevación animada, barra de vida con rastro, estados que entran y salen, velo al caer y esquirlas al romperse (más en los jefes).
- **Interfaz**: brillo al pulsar botones, victoria con rayos y subida de nivel destacada, objetos que aparecen con rebote, tiradas de escena que se iluminan o dan un respingo, oro animado en el pueblo y paso de la ficha en el mapa.
- Solo capa visual: sin cambios en el motor, las reglas, las aventuras ni la duración de los turnos.

## 16 de noviembre de 2026 — Decisiones que dejan huella

- **Objetivos de combate con consecuencias** (`okFx` / `failFx` en `objetivos.ts`): el vigía del pozo (z1_e06) da la alarma y la prisión (z2_e01) espera con refuerzos; rendir a la dríade (b4_e02) quita un árbol despertado al Corazón Hueco; si el kobold del tributo (m4_e03) da la voz, Vharzûl tiene un kobold más; el resinero rescatado (b2_e08) abre una vía nueva en la caja de los resineros (`if` en las opciones de escena).
- Las decisiones que añaden o quitan enemigos se aplican después del ajuste al grupo, así que se notan con cualquier tamaño de grupo (salvo el héroe solo en la zona 1, que sigue con un único enemigo).
- **Vías de aliados equilibradas** en 10 escenas: siguen siendo seguras, pero otra vía con tirada da algo más.
- **La viga que cede** (z1_p01): opción segura con poco premio u opción arriesgada con una cuerda que abre el arcón del pozo.
- **Variantes revisadas** por amenaza (PG × daño por asalto): fuera la serpiente constrictora gigante del jabalí gigante (×4) y el hipogrifo pasa de la arpía (×2) al oso pardo de la montaña.

## 16 de noviembre de 2026 — Más decisiones tácticas

- **12 objetivos opcionales nuevos** sin reloj: «que el primero en caer sea…» y «que no caiga nadie del grupo». Premios con objetos tácticos (red, fuego de alquimista, agua bendita, vial de ácido, poción de resistencia al frío).
- **Previsión de la tirada** al elegir objetivo y en la explicación de cada ataque: probabilidad aproximada con las mismas reglas del SRD 5.2.1 (CA, bonificador, ventaja, desventaja, cobertura), sin tocar los dados.
- El registro explica cada ventaja o desventaja y avisa cuando un enemigo cambia de objetivo porque el grupo ha cambiado de fila.
- **13 vías de aliados** en escenas de las tres aventuras: solo aparecen si ese aliado va en el grupo; nunca son la única solución.
- Probabilidad aproximada en las pruebas de las escenas y ajuste «Combate pausado».

## 6 de noviembre de 2026 — Narrativa independiente del mapa (PR #13)

- Revisión de **83 introducciones de escenas** de las tres aventuras: Hondaroca (30), El Corazón Hueco (27) y El Invierno del Dragón (26).
- Ajuste de **23 resultados de decisiones** y **5 diálogos** que dependían de ubicaciones u objetos no garantizados visualmente.
- El motor deja de mostrar «ya lo veis en el mapa» / «ya aparece en el mapa» al descubrir secretos.
- El resultado narrativo es neutro: «Habéis descubierto un secreto».
- Se mantienen los efectos de decisiones, recompensas, encuentros, rutas y estadísticas.

## 6 de noviembre de 2026 — Equilibrio y progresión (PR #12)

- Jefes únicos, sin duplicación por el escalado automático.
- Límites ordinarios de enemigos adaptados al grupo (1, 2, 3 o 4), con excepciones por decisiones que añaden refuerzos.
- Refuerzos de acompañantes con límite de tres enemigos por fila.
- Corrección de la experiencia recibida por derrotar a los jefes cuyo PX técnico es cero.
- Montículo andante de la ciénaga convertido en un encuentro evitable con aviso.
- Penalización de derrota reducida al **10 % del oro**.
- Nuevas pruebas de regresión de escenas y equilibrio.

## Revisión narrativa integral anterior (PR #11)

- Revisión de la coherencia de introducciones, diálogos, elecciones y textos de las tres aventuras.
- Mejora de la continuidad narrativa, sin convertir los aliados opcionales en narradores indispensables.
- Revisión de las conversaciones de aliados en la posada.

## Sistemas presentes en el juego

- Cuatro aventuras encadenadas (niveles 2, 3, 4 y 5 al llegar al jefe), cuatro zonas por aventura y un pueblo de partida en cada una.
- Seis especies elegibles (humano, elfo, enano, mediano, dracónido y tiefling) y ocho clases (guerrero, clérigo, pícaro, mago, explorador, paladín, bárbaro y brujo).
- Héroe con hasta tres aliados intercambiables, afinidad y charlas en la posada.
- Exploración hexagonal, elementos dinámicos, secretos, decisiones con consecuencias y combates por turnos con dos filas y enemigos del SRD 5.2.1.
- Descansos, tiendas, templo, inventario, consumibles, baúl, diario, galería, copias de partida y progresión entre aventuras.
- Versión web con modo escritorio y atajos de teclado en combate; modo desarrollador con un interruptor por ayuda.
- Validación de aventuras, lint, pruebas automatizadas, pruebas en navegador y estudio opcional con bot.

## Advertencia sobre pruebas

El historial de cambios no implica que se haya generado o verificado un APK después de cada PR. Para generar una versión de prueba, ejecutar manualmente el workflow **Android APK** en GitHub Actions. Los estudios simplificados de combate no equivalen a ejecutar partidas completas con el motor real.
