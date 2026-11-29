# Suelos y paredes de las salas: Hondaroca, zona 1 (la mina)

Prueba para sustituir el mapa de casillas con textura por **una ilustración de fondo por sala**, solo con suelo y paredes. Puertas, raíles, vagonetas, cofres, antorchas, agua, PNJ, barreras y la rejilla de hexágonos los sigue poniendo el juego encima.

Plano de la zona entera, para orientarse (no hace falta dárselo a ChatGPT):

![Plano de la zona 1](plano-zona.png)

Cada sala incluye los pasillos que salen de ella, para que no queden huecos entre imágenes. Los pasillos secretos van con su sala secreta: en la sala desde la que se descubren, la pared se pinta entera para no destripar el secreto.

## Qué adjuntar en ChatGPT

1. **Primer mensaje** de un chat nuevo: adjunta la [imagen maestra](../../referencia-maestra.png), el [suelo de la mina](../../../../assets/img/suelo_mina.webp) y la [pared de la mina](../../../../assets/img/pared_mina.webp), y pega el bloque del lote 1. Adjunta también el esquema de la primera sala (Z1-01).
2. Para cada sala siguiente, escribe `siguiente` **y adjunta su esquema** (enlazado en cada sala).
3. Son 11 salas: lote 1 con 6 y lote 2 con 5, cada lote en un chat nuevo para que el estilo no derive.

Cómo leer un esquema: **claro** = suelo por donde se anda; **gris** = pared de roca vista desde arriba; **azul** = hueco de salida hacia otra sala; **negro** = roca maciza, fuera del mapa.

## Bloque del lote (pegar tal cual, cambiando solo la lista de PROMPTS)

```text
Te paso un lote de prompts numerados para un RPG de fantasía medieval. Cada uno es la PLANTA de una sala de mazmorra vista desde arriba: solo suelo y paredes. Adjunto la imagen maestra de estilo, dos texturas aprobadas del suelo y la pared de esta zona, y el ESQUEMA de la sala que toca.

FORMA DE TRABAJAR:
- Genera SOLO la imagen del primer prompt y espera.
- Cada vez que yo escriba "siguiente" y adjunte un esquema nuevo, genera el siguiente prompt de la lista usando ESE esquema.
- Una sola imagen por respuesta. Antes de la imagen escribe únicamente su código, sin más comentarios.
- Si vuelvo a escribir el código de un prompt, repite esa imagen corrigiendo lo que te diga.
- Mantén el mismo estilo, paleta e iluminación en todo el lote: todas las salas son de la misma mina y van una junto a otra.

REGLAS COMUNES A TODOS LOS PROMPTS DEL LOTE:
VISTA: cenital estricta, cámara perpendicular al suelo, como un mapa de mesa pintado. Sin perspectiva, sin ángulo isométrico, sin ver las paredes de lado.
FORMATO: exactamente el mismo tamaño y proporción que el esquema adjunto (lo indica cada prompt).
EL ESQUEMA MANDA (muy importante): la imagen debe encajar encima del esquema. Respeta la posición, el tamaño y la forma de cada zona:
- Zona CLARA = suelo transitable de la sala. Píntalo como suelo de roca y tierra.
- Banda GRIS = pared: el borde de roca maciza que rodea el suelo, visto desde arriba (crestas, grietas y bloques de roca).
- Zonas AZULES = huecos de salida: el suelo sigue hacia otra galería. Píntalas como suelo que se estrecha y se pierde en la penumbra hacia el borde. NUNCA pintes nada azul.
- NEGRO = roca maciza fuera del mapa: déjalo negro o casi negro, sin detalle.
- El contorno entre suelo y pared debe ser natural e irregular, como roca excavada, nunca escalonado ni en hexágonos, pero sin apartarse apenas de la línea del esquema. No añadas huecos, salidas ni pasadizos que no estén en el esquema; donde el esquema tiene pared, la pared es continua.
SOLO SUELO Y PAREDES: nada de objetos. Prohibido dibujar vagonetas, raíles, traviesas, cajas, barriles, sacos, herramientas, antorchas, lámparas, hogueras, puertas, rejas, escaleras, puentes, agua, charcos, setas, huesos, cadáveres, cofres, muebles, personajes ni criaturas: todo eso lo pone el juego encima. Solo detalles planos y pequeños del propio terreno: polvo, gravilla fina, piedrecitas, grietas, manchas, marcas de arrastre y marcas de pico en la roca.
LUZ: suave y bastante uniforme en todo el suelo, ligeramente cálida, con una sombra estrecha donde la pared se junta con el suelo. Sin focos de luz ni sombras proyectadas por objetos que no existen, y sin viñeteado fuerte: el juego añade la niebla y la iluminación.
ZONA: mina de montaña recién abandonada. Roca pardo grisácea con vetas ocres, suelo de tierra parda apisonada con gravilla, como las dos texturas adjuntas; algunas vigas de madera de entibado pueden asomar empotradas en la banda de pared, nunca encima del suelo.
NUNCA dibujes hexágonos, casillas, cuadrícula, flechas, textos, letras, números, marcos ni interfaz.

ESTILO ARTÍSTICO (obligatorio): pintura digital semirrealista de fantasía medieval épica. Pincelada visible con un acabado detallado y cuidado. Paleta terrosa de marrones, grises, ocres y dorados apagados; los colores mágicos intensos, solo donde el prompt lo pida.
EVITAR: estética infantil, caricaturesca o anime, aspecto fotográfico, aspecto de render 3D y exceso de detalle que compita con los objetos que se pondrán encima.
REFERENCIA: la imagen maestra establece el estilo (tratamiento pictórico, paleta y atmósfera); las texturas adjuntas, el material del suelo y la pared. No copies sus escenarios.

PROMPTS:
[aquí van los prompts del lote, copiados de abajo]
```

## Lote 1

### Z1-01 · Boca de la mina

Esquema: [z1_r01.png](z1_r01.png) (1536x1024)

```text
[Z1-01] Boca de la mina. Horizontal 1536x1024, igual que el esquema. Sala de entrada a la mina, a la izquierda, unida por un túnel recto que sale hacia la derecha; la salida azul de la derecha sigue hacia la galería de extracción. Es la boca de la mina: el suelo de la sala tiene tierra más clara y seca, pisada por muchas botas, con algo de polvo de fuera y una luz diurna fría muy suave que entra por la parte izquierda. Roca de la entrada agrietada y dañada, con gravilla suelta junto a las paredes. El túnel es más oscuro y estrecho.
```

### Z1-02 · Galería de extracción

Esquema: [z1_r02.png](z1_r02.png) (1024x1024)

```text
[Z1-02] Galería de extracción. Cuadrada 1024x1024, igual que el esquema. Galería estrecha y sinuosa que serpentea por la roca. Tiene tres salidas: dos juntas arriba a la derecha (hacia la boca de la mina y hacia la cámara de las poleas) y una abajo a la izquierda (hacia el almacén de herramientas). Paredes con marcas de pico recientes y claras sobre la roca, y vigas de entibado empotradas a intervalos en la banda de pared. Suelo de tierra con esquirlas de roca recién arrancada.
```

### Z1-03 · Almacén de herramientas

Esquema: [z1_r03.png](z1_r03.png) (1024x1024)

```text
[Z1-03] Almacén de herramientas. Cuadrada 1024x1024, igual que el esquema. Ensanchamiento redondeado de la galería, más llano que el resto. Salidas: a la izquierda (hacia el pasadizo de las marcas), a la derecha (hacia la galería de extracción) y un pasillo corto abajo a la derecha (hacia el cruce de los raíles). Suelo de tierra apisonada con manchas de aceite y marcas de arrastre, como si se hubieran movido cosas pesadas. La pared de abajo es roca continua, sin ningún hueco.
```

### Z1-04 · Cruce de los raíles

Esquema: [z1_r04.png](z1_r04.png) (1536x1024)

```text
[Z1-04] Cruce de los raíles. Horizontal 1536x1024, igual que el esquema. Cámara de roca en forma de cruz donde convergen varias galerías. Dos salidas a la izquierda (hacia el almacén de herramientas y hacia el campamento de los mineros). El brazo de la derecha termina en roca maciza, sin ningún hueco a la derecha ni abajo a la derecha, y los brazos de arriba y abajo son cortos y ciegos. Suelo de tierra muy compactada por el paso de vagonetas, más liso en el centro de la cruz, sin dibujar raíles ni surcos.
```

### Z1-05 · Campamento de los mineros

Esquema: [z1_r05.png](z1_r05.png) (1536x1024)

```text
[Z1-05] Campamento de los mineros. Horizontal 1536x1024, igual que el esquema. Cámara amplia y redondeada a la izquierda, con un pasillo hacia arriba a la derecha (hacia el cruce de los raíles). Dos salidas abajo: en el centro (hacia la cámara del agua negra) y a la derecha (hacia el pozo de las profundidades). Suelo seco y bastante llano donde se acampaba, con ceniza dispersa muy tenue, sin hoguera, y tierra removida. La pared de arriba es roca continua, sin ningún hueco.
```

### Z1-06 · Pozo de las profundidades

Esquema: [z1_r06.png](z1_r06.png) (1024x1536)

```text
[Z1-06] Pozo de las profundidades. Vertical 1024x1536, igual que el esquema. Cavidad natural larga y retorcida que baja desde arriba a la izquierda (salida azul hacia el campamento) hasta el fondo, abajo. Roca más antigua, húmeda y fría que en el resto de la mina, de un gris azulado apagado, sin vigas. El suelo baja y se oscurece hacia el fondo; en el tramo final de abajo empiezan a asomar losas de piedra tallada, muy gastadas y agrietadas, de una construcción enana antigua.
```

## Lote 2 (chat nuevo)

### Z1-07 · Cámara de las poleas

Esquema: [z1_r07.png](z1_r07.png) (1024x1024)

```text
[Z1-07] Cámara de las poleas. Cuadrada 1024x1024, igual que el esquema. Cámara amplia y redondeada con una única salida abajo (hacia la galería de extracción). Suelo cubierto de polvo de mineral ocre y rojizo, más denso en el centro, con marcas de arrastre. Algunas vigas gruesas de entibado empotradas en la banda de pared.
```

### Z1-08 · Pasadizo de las marcas

Esquema: [z1_r08.png](z1_r08.png) (1536x1024)

```text
[Z1-08] Pasadizo de las marcas. Horizontal 1536x1024, igual que el esquema. Sala alargada y estrecha con una única salida a la derecha (hacia el almacén de herramientas). En la banda de pared, rayas sencillas de tiza blanca hechas por los mineros mezcladas con trazos negros toscos, solo rayas y flechas simples, nunca letras ni números. Suelo de tierra con polvo de tiza blanca caído junto a las paredes.
```

### Z1-09 · Cámara del agua negra

Esquema: [z1_r09.png](z1_r09.png) (1024x1024)

```text
[Z1-09] Cámara del agua negra. Cuadrada 1024x1024, igual que el esquema. Cámara redondeada con la salida arriba (hacia el campamento de los mineros). Ambiente húmedo: roca oscura y brillante de humedad, con verdín y vetas minerales; suelo húmedo y más oscuro, con una fisura estrecha en la roca. Sin agua ni charcos. Un levísimo reflejo violeta apagado en la roca húmeda del centro, muy sutil.
```

### Z1-S01 · Caseta del entibador (secreta)

Esquema: [z1_s01_r01.png](z1_s01_r01.png) (1536x1024)

```text
[Z1-S01] Caseta del entibador. Horizontal 1536x1024, igual que el esquema. Pequeño taller escondido a la izquierda, al que se llega por un pasadizo angosto y oculto que sale hacia la derecha; salidas arriba a la derecha (hacia el almacén) y a la derecha (hacia el campamento). La sala está reforzada con tablones y vigas empotrados en la banda de pared. Suelo de tierra cubierto de serrín y virutas de madera. El pasadizo es tosco, estrecho y sin vigas.
```

### Z1-S02 · Sala de avisos (secreta)

Esquema: [z1_s02_r01.png](z1_s02_r01.png) (1024x1024)

```text
[Z1-S02] Sala de avisos. Cuadrada 1024x1024, igual que el esquema. Cámara pequeña y escondida, con un hueco estrecho arriba (hacia el cruce de los raíles). Paredes alisadas a pico con más cuidado que en el resto de la mina. Suelo de tierra seca y limpia, barrida, con poca gravilla.
```

## Cómo devolver las imágenes

Guárdalas con el nombre de su esquema (`z1_r01.png`, `z1_r02.png`…). Cuando estén, se programará el encaje: [`encaje.json`](encaje.json) guarda, para cada esquema, el tamaño del lienzo, la escala y el desplazamiento respecto a las casillas del juego, para colocar cada imagen exactamente debajo de su rejilla.
