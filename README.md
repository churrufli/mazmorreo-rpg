<p align="center"><img src="assets/img/logo.webp" alt="Mazmorreo" width="480"></p>

<p align="center">
  <a href="https://churrufli.github.io/mazmorreo-rpg/"><b>Web del proyecto</b></a> ·
  <a href="https://churrufli.github.io/mazmorreo-rpg/jugar/"><b>Jugar en el navegador</b></a> ·
  <a href="../../releases">Descargar APK</a> (se actualiza menos que la web) ·
  <a href="CONTRIBUTING.md"><b>Participa en el proyecto</b></a>
</p>

<p align="center">
  <a href="https://discord.gg/VvKXn7ZMEG"><img src="https://img.shields.io/badge/%C3%9Anete%20a%20nuestro%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Únete a nuestro Discord" height="44"></a>
</p>

<p align="center"><b>Hecho para jugar en español, pensado para quienes juegan a Dragones y Mazmorras en español.</b></p>

<p align="center"><b>Proyecto abierto: colabora en código, narrativa, arte, mapas o combate, también con tu IA.</b></p>

<p align="center">
  <img src="docs/capturas/menu.webp" alt="Pantalla de inicio" width="200">
  <img src="docs/capturas/clase.webp" alt="Creación del héroe" width="200">
  <img src="docs/capturas/pueblo.webp" alt="Pueblo de Valdescarcha" width="200">
  <img src="docs/capturas/combate.webp" alt="Combate por turnos" width="200">
</p>

# Mazmorreo

**RPG de fantasía medieval para Android**, pensado para jugar con el móvil en vertical y diseñado para jugar en solitario, sin director de juego. Crea un héroe, explora mazmorras y territorios mediante mapas de casillas hexagonales, toma decisiones con consecuencias y combate por turnos junto a los aliados que elijas.

El juego está **pensado para jugar en español** y se dirige sobre todo a quienes juegan a **Dragones y Mazmorras en español**: textos, reglas y nombres están en castellano, sin traducciones a otros idiomas por ahora.

El sistema parte de las reglas de quinta edición del **SRD 5.2.1** (2024), adaptadas a una experiencia táctil y a grupos de uno a cuatro personajes. Es un proyecto independiente, en desarrollo, y los APK publicados son **versiones de prueba**. La experiencia de referencia es Android con el móvil en vertical. La versión web se juega igual en el móvil y, en una ventana apaisada de ordenador, pasa a un **modo escritorio** propio.

## Las cuatro aventuras

| Orden | Aventura | Punto de partida | Ambientación y conflicto | Nivel al llegar al jefe |
| --- | --- | --- | --- | --- |
| 1 | **Las profundidades de Hondaroca** | **Valdescarcha** | Minas abandonadas, ruinas enanas, cripta real y monasterio hundido. El mago **Maese Orvane** amenaza las profundidades. | El grupo llega al jefe con **nivel 2**. |
| 2 | **El Corazón Hueco** | **Vegaumbría** | El **Bosque de Umbría** se ha vuelto hostil. Desapariciones, una ciénaga y secretos antiguos conducen hasta el propio Corazón del bosque. | El grupo llega al jefe con **nivel 3**. |
| 3 | **El Invierno del Dragón** | **Cumbrenieve** | Un paso nevado, bosques helados y una fortaleza enana conducen al dragón blanco **Vharzûl**. | El grupo llega al jefe con **nivel 4**. |
| 4 | **La Tumba de los Reyes Serpiente** | **Arenaroja** | Bajo las Colinas de Ocre, una tumba de hombres serpiente esconde al hechicero **Xiximanter**, que secuestra a la gente del pueblo. Basada en *Tomb of the Serpent Kings*, de Skerples (CC BY-NC-SA). | El grupo llega al jefe con **nivel 5**. |

Las aventuras se desbloquean **en orden**. Cada una tiene **cuatro zonas**, salas, encuentros, personajes, decisiones y recompensas propias. Existen secretos relacionados entre aventuras que pueden animar a regresar a zonas anteriores.

## Cómo se juega

- **Héroe y aliados:** crea tu personaje, escoge especie (humano, elfo, enano, mediano, dracónido o tiefling) y clase (guerrero, clérigo, pícaro, mago, explorador, paladín, bárbaro o brujo) y forma un grupo de hasta **cuatro** (tu héroe y tres aliados). Los aliados conocidos pueden cambiarse en la **posada**; no es obligatorio llevar siempre a los mismos.
- **Exploración hexagonal:** descubre zonas con niebla de guerra, muévete tocando el mapa, investiga secretos y vuelve a lugares anteriores. Hay encuentros al explorar y al regresar a determinadas zonas.
- **Combate táctico por turnos:** iniciativa, tiradas de d20, ataques, conjuros, habilidades, estados y dos filas de combate (**vanguardia y retaguardia**). Las fichas de los enemigos siguen el SRD 5.2.1 y cada familia tiene su carácter (los goblins huyen si cae su jefe, los no muertos no sueltan a su presa…). Algunas batallas incluyen objetivos opcionales con consecuencias. El primer combate trae un tutorial.
- **Escenas con decisiones:** puedes negociar, ayudar, arriesgarte, investigar o evitar enfrentamientos. Las elecciones pueden alterar oro, objetos, pistas, secretos y composición de encuentros.
- **Progresión y recursos:** equipo, armas, pociones y consumibles del SRD (red, fuego de alquimista, pociones de velocidad, heroísmo o resistencia…), botín, descansos cortos y largos, templo, tiendas y un baúl compartido entre posadas. Al comprar o repartir equipo se compara con lo que ya lleva cada personaje.
- **Relaciones con compañeros:** conversaciones desbloqueables en la posada y **afinidad**; al completar su tercera charla, un aliado obtiene **Inspiración heroica**.
- **Diario y galería:** registro de acontecimientos, personajes conocidos, pistas pendientes e ilustraciones de personajes, lugares y escenas.
- **Copias de partida:** cada archivo de guardado se puede exportar (con Compartir en Android, como archivo en la web) y restaurar en un archivo vacío.

## Equilibrio y dificultad

El juego **mantiene como referencia el SRD 5.2.1**, pero ajusta la composición de los encuentros a un videojuego individual:

- Los combates normales usan presupuestos moderados para la progresión del jugador y límites de enemigos según el tamaño del grupo: **1 / 2 / 3 / 4** enemigos para grupos de **1 / 2 / 3 / 4** personajes, respectivamente, en el ajuste ordinario. Las **decisiones con refuerzos** pueden modificar esos límites.
- Los jefes finales son **únicos**: el escalado no puede generar copias de Orvane, el Corazón o Vharzûl.
- Los refuerzos se asignan a criaturas acompañantes elegibles, respetando las **dos filas** y un máximo de **tres enemigos por fila**.
- En el comienzo de Hondaroca, cuando el héroe está solo, se limita el número de enemigos y los goblins guerreros se sustituyen por esbirros.
- Un encuentro especialmente peligroso con un **montículo andante** en la ciénaga se ha hecho **evitable**, con aviso narrativo.
- Tras una derrota se regresa al último guardado con una penalización del **10 % del oro**.
- Los jefes conceden su recompensa de experiencia completa incluso cuando se reduce el número de acompañantes.

Estos ajustes **no garantizan** que todas las clases o composiciones tengan la misma dificultad. Hay pruebas automáticas y un estudio de jugabilidad con bot, pero los resultados de simulaciones simplificadas no deben interpretarse como partidas completas del motor.

## Narrativa y representación del mapa

Las escenas se escriben para funcionar **independientemente del decorado gráfico del mapa**. No deben afirmar que existe una escalera, saco, pared, puerta, pasadizo u otro elemento físico visible si no está garantizado en la representación. Los objetos que forman parte de una **escena interactiva** pueden mencionarse dentro de esa escena, sin prometer que aparecen dibujados en la casilla.

La revisión narrativa de las cuatro aventuras incluye introducciones de escenas, diálogos y consecuencias de decisiones. El motor usa el aviso neutro **«Habéis descubierto un secreto»**, sin mensajes como «ya lo veis en el mapa». Los secretos y sus efectos siguen funcionando.

## Versión para navegador

La adaptación web reutiliza el juego con React Native Web. Incluye guardado local, ilustraciones, fuentes y audio. Se puede jugar en **[churrufli.github.io/mazmorreo-rpg/jugar](https://churrufli.github.io/mazmorreo-rpg/jugar/)**, y es **la forma recomendada de jugar**: la web recibe las novedades antes y con más frecuencia que la APK. Las partidas se guardan en tu navegador, sin cuentas ni registro.

En el móvil se ve igual que en Android. En una ventana apaisada de al menos 900 px de ancho se activa el **modo escritorio**: la interfaz va en una columna central con las ilustraciones fundidas a negro a los lados, el pueblo, la tienda y la posada en dos columnas, el registro del combate como panel lateral, la rueda del ratón para acercar el mapa y **atajos de teclado en combate** (1-9 eligen las acciones de la categoría abierta y Esc cancela). Consulta [la guía web](docs/WEB.md) para ejecución, pruebas y publicación.

## Descargar e instalar en Android

> **La APK no se publica con la misma frecuencia ni continuidad que la versión web.** La web se actualiza mucho más a menudo, así que recomendamos jugar desde **[el navegador](https://churrufli.github.io/mazmorreo-rpg/jugar/)**.

1. Abre **[Releases](../../releases)** y descarga el último archivo `mazmorreo-N.apk`.
2. Instálalo en tu móvil Android; si el sistema lo solicita, autoriza la instalación desde esa fuente.
3. **Si tenías una APK anterior a la v0.143, desinstálala primero**: desde esa versión las APK se firman con otra clave y no se instalan encima de las antiguas. Las partidas de la versión anterior se pierden.
4. Las versiones de prueba están pensadas para actualizar la aplicación existente. **Haz una copia de seguridad de tus datos si son importantes**: la conservación de partidas puede depender de la firma y la compatibilidad entre versiones.

> **Versión:** el workflow de GitHub Actions genera la etiqueta `v0.N` y el archivo `mazmorreo-N.apk`, donde `N` es el número de ejecución de ese workflow. El `version` de `package.json` no identifica por sí solo el APK publicado.

## Desarrollo

**Tecnologías:** React Native **0.81.6** (CLI, sin Expo), React **19**, TypeScript, Zustand, MMKV, SVG y Android/Gradle. La compilación de CI usa **Node.js 22** y **JDK 17**.

```bash
npm ci
npx tsc --noEmit
npm run lint
npm test -- --ci --runInBand
npm run validate:adventures
npm run web:build
```

Para ejecutar en Android con un entorno React Native configurado:

```bash
npm run android
```

### Compilación del APK

La compilación de publicación se inicia **manualmente** en **[Actions → Android APK](../../actions/workflows/android.yml)** mediante **Run workflow**, sobre la rama deseada (normalmente `master`). El flujo instala dependencias, comprueba TypeScript (los tests ya se pasan en la validación de cada PR), genera un APK `assembleRelease`, lo adjunta como artefacto y publica una **pre-release** en GitHub Releases.

**No** se ejecuta automáticamente en cada push. Una PR fusionada **no implica** que exista un APK nuevo.

### Pruebas y estudio de jugabilidad

```bash
npm test
npm run validate:adventures
EQUILIBRIO=1 npx jest equilibrio --runInBand
ESTUDIO=1 N=20 npx jest estudio --runInBand
```

Otro estudio con el bot mide a qué nivel llega el grupo a cada jefe: `NIVELES=1 N=10 npx jest niveles --runInBand`.

En PowerShell, establece las variables con `$env:ESTUDIO="1"; $env:N="20"` antes del comando Jest. El estudio con bot es **informativo**, no una prueba concluyente de equilibrio, y no sustituye las pruebas en dispositivos reales.

### Modo desarrollador

En **Ajustes**, con su clave, se activa el modo desarrollador. Cada ayuda tiene su interruptor (todas encendidas al activarlo): mapa entero, teletransporte, superar obstáculos, superar pruebas, ganar combate, oro infinito, viajar a cualquier pueblo, subir al nivel de la aventura y empezar la aventura de cero. Sirve para probar el juego; no es para partidas normales.

### Archivos principales

| Ruta | Contenido |
| --- | --- |
| `src/data/hondaroca.json` | Historia, salas, encuentros y decisiones de Hondaroca. |
| `src/data/corazon.json` | Contenido de El Corazón Hueco. |
| `src/data/montana.json` | Contenido de El Invierno del Dragón. |
| `src/data/tumba.json` | Contenido de La Tumba de los Reyes Serpiente. |
| `src/data/charlas.json` | Conversaciones de afinidad de los aliados. |
| `src/engine/aventuras.ts` | Registro de aventuras, pueblos, jefes, aliados y progresión. |
| `src/engine/escenas.ts` | Resolución de decisiones, secretos y ajuste de enemigos. |
| `src/engine/combat.ts` | Combate por turnos, IA enemiga y recompensas. |
| `src/engine/elementos.ts` | Elementos dinámicos del mapa (puertas, verjas, palancas, barreras). |
| `src/engine/copia.ts` | Copias de seguridad de las partidas. |
| `src/engine/desarrollador.ts` | Ayudas del modo desarrollador. |
| `src/data/srd.ts` | Clases, especies, objetos y criaturas del SRD 5.2.1. |
| `src/data/ayuda.ts` | Ayuda integrada y novedades del juego. |
| `src/engine/*.test.ts` | Pruebas de reglas, escenas, economía, equilibrio y partidas. |
| `scripts/validar-aventuras.mjs` | Validación de datos de aventuras. |
| `scripts/generar-plano.mjs` | Generación del plano hexagonal. |
| `scripts/convertir-arte.sh` | Conversión del arte a WebP y generación de referencias. |
| `src/ui/escritorio.ts`, `src/ui/teclado.web.ts` | Modo escritorio y atajos de teclado de la web. |
| `.github/workflows/android.yml` | Compilación manual del APK y publicación de pruebas. |
| `.github/workflows/pages.yml` | Publicación de la web en GitHub Pages al actualizar `master`. |

## Documentación adicional

- [Historial de cambios destacados](CHANGELOG.md).
- [Guía de mantenimiento de contenido, narrativa y equilibrio](docs/GUIA_CONTENIDOS.md).
- [Guía de la versión web](docs/WEB.md).
- [Guía de arte](docs/GUIA_ARTE.md) e [imagen maestra](docs/arte/referencia-maestra.png).
- [Colaborar con tu IA](docs/COLABORAR_CON_IA.md).
- [Créditos](CREDITS.md), [avisos](NOTICE.md) y [licencias del contenido](LICENSE-CONTENIDO.md).

## Estado del proyecto

**En desarrollo activo.** Las cuatro aventuras están integradas en el repositorio y se han revisado la narrativa, las fichas de los enemigos frente al SRD 5.2.1, el equilibrio de encuentros, la gestión de aliados y la documentación del juego. La música de la cuarta aventura es provisional. Sigue siendo necesario **verificar las compilaciones, ejecutar las pruebas y comprobar la dificultad en partidas reales** tras los cambios.

Repositorio: [github.com/churrufli/mazmorreo-rpg](https://github.com/churrufli/mazmorreo-rpg).

## Colaborar

**¡Participa!** Se buscan colaboraciones en código, narrativa, arte, mapas, combate, sonido y equilibrio, a mano o con tu IA. Este juego se ha hecho así: una persona decide y una IA lo programa, lo escribe o lo dibuja siguiendo las reglas del repositorio.

1. Lee [CONTRIBUTING.md](CONTRIBUTING.md).
2. Conecta tu IA con la guía [Colaborar con tu IA](docs/COLABORAR_CON_IA.md), que trae plantillas por área para Claude Code, Codex, Copilot, Cursor, Gemini o ChatGPT.
3. Elige un issue con la etiqueta `buena primera tarea` y abre una PR.

## Licencias

- **Código:** MIT ([LICENSE](LICENSE)).
- **Arte y textos:** CC BY-NC-SA 4.0 ([LICENSE-CONTENIDO.md](LICENSE-CONTENIDO.md)).
- **Reglas:** SRD 5.2.1 de Wizards of the Coast, CC BY 4.0 ([NOTICE.md](NOTICE.md)).
- **Tipografías, iconos, música y sonido:** ver [CREDITS.md](CREDITS.md). La música está hecha con Suno y queda fuera de las licencias del proyecto (solo uso no comercial); ambientes y efectos son CC0 o CC BY.

Las ilustraciones se generaron con IA (ChatGPT) y se revisaron a mano.

## Aviso legal

Dungeons & Dragons, D&D, Dragones y Mazmorras y Wizards of the Coast son marcas de Wizards of the Coast LLC. Mazmorreo es un proyecto de fans no oficial y gratuito: no está patrocinado, aprobado ni afiliado a Wizards of the Coast. Las reglas proceden del SRD 5.2.1, que Wizards of the Coast publica con licencia CC BY 4.0.

*Dungeons & Dragons, D&D and Wizards of the Coast are trademarks of Wizards of the Coast LLC. Mazmorreo is unofficial fan content, free of charge, and is not sponsored, approved or affiliated with Wizards of the Coast. Rules come from the SRD 5.2.1, licensed by Wizards of the Coast under CC BY 4.0.*

Atribución del SRD: *This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.*
