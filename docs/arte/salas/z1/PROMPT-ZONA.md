# Zona 1 de Hondaroca en una sola imagen

En vez de una imagen por sala, ChatGPT pinta la mina entera y **el plano del juego se saca de la imagen**: se pone la rejilla de hexágonos encima, las casillas que caen sobre suelo pasan a ser suelo y se recolocan puertas, objetos, cofres y encuentros en las salas nuevas. Así no hace falta que ChatGPT acierte la forma exacta, solo que respete qué sala da a cuál.

## Qué adjuntar

Un chat nuevo con la [imagen maestra](../../referencia-maestra.png), el [suelo de la mina](../../../../assets/img/suelo_mina.webp), la [pared de la mina](../../../../assets/img/pared_mina.webp) y el [esquema de la zona](zona-entera.png) como guía aproximada. Pide la imagen en **vertical 1024x1536**.

## Prompt

```text
Planta de una mina entera para un RPG de fantasía medieval, vista desde arriba como un mapa de mesa pintado: SOLO suelo y paredes. Adjunto la imagen maestra de estilo, dos texturas aprobadas del suelo y la pared de esta mina, y un ESQUEMA orientativo de la distribución.

FORMATO: vertical 1024x1536. VISTA: cenital estricta, cámara perpendicular al suelo, sin perspectiva ni ángulo isométrico.

DISTRIBUCIÓN: usa el esquema como guía de la colocación (claro = suelo, gris = pared, negro = roca maciza). Puedes suavizar y mejorar las formas, pero respeta qué sala está junto a cuál y por dónde se conectan. Once salas de roca excavada, cada una de unos 3 a 4 pasos de ancho, unidas por galerías estrechas:
1. Boca de la mina (arriba a la izquierda). Algo de luz diurna fría junto a su borde.
2. Galería de extracción: galería sinuosa a la derecha de la boca. Une la boca, la cámara de las poleas y el almacén.
3. Cámara de las poleas (arriba del todo, a la derecha). Solo da a la galería de extracción.
4. Almacén de herramientas (en el centro). Da a la galería, al pasadizo de las marcas, al cruce de los raíles (por un pasillo corto) y, por un pasadizo oculto, a la caseta del entibador.
5. Pasadizo de las marcas (a la izquierda del almacén). Solo da al almacén.
6. Caseta del entibador (a la izquierda, debajo del pasadizo de las marcas). Sala escondida: solo se llega por un pasadizo angosto y tosco.
7. Cruce de los raíles (a la derecha del centro). Cámara en cruz; da al almacén y al campamento.
8. Sala de avisos (a la derecha, debajo del cruce). Sala escondida: solo se llega desde el cruce por un hueco angosto.
9. Campamento de los mineros (debajo del almacén). Da al cruce, a la cámara del agua negra y al pozo.
10. Cámara del agua negra (abajo a la izquierda). Roca más húmeda y oscura, con verdín. Solo da al campamento.
11. Pozo de las profundidades: cavidad larga que baja desde el campamento hasta el borde inferior de la imagen. Roca más fría y gris azulada; al final asoman losas de piedra enana gastadas. Es la salida hacia la zona siguiente.
Entre salas que no se conectan, la roca es continua. Las paredes entre salas pueden ser finas.

SOLO SUELO Y PAREDES: nada de objetos. Prohibido dibujar vagonetas, raíles, cajas, barriles, sacos, herramientas, antorchas, hogueras, puertas, rejas, escaleras, agua, charcos, setas, huesos, muebles, personajes ni criaturas: todo eso lo pone el juego encima. Solo detalles planos del terreno: polvo, gravilla, grietas, manchas, marcas de arrastre y de pico. Pueden asomar vigas de entibado empotradas en la roca de las paredes, nunca sobre el suelo.
CONTRASTE: el suelo debe distinguirse claramente de la pared en toda la imagen (suelo de tierra parda más clara y lisa; pared de roca más oscura y abultada), y fuera de la mina todo negro.
LUZ: suave y bastante uniforme, sin focos ni viñeteado fuerte; el juego añade niebla e iluminación.
NUNCA dibujes hexágonos, cuadrícula, flechas, textos, letras, números, marcos ni interfaz.

ESTILO ARTÍSTICO (obligatorio): pintura digital semirrealista de fantasía medieval épica, pincelada visible y acabado cuidado. Paleta terrosa de marrones, grises, ocres y dorados apagados. Sin estética infantil, caricaturesca o anime, sin aspecto fotográfico ni de render 3D. Sigue el estilo de la imagen maestra y el material de las texturas adjuntas, sin copiar sus escenarios.
```
