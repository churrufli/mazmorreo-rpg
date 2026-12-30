# Créditos

## Reglas

- **System Reference Document 5.2.1** de Wizards of the Coast LLC, con licencia CC BY 4.0. Atribución completa en [NOTICE.md](NOTICE.md).

## Aventuras

- **La Tumba de los Reyes Serpiente** está basada en *Tomb of the Serpent Kings*, de Skerples ([Coins and Scrolls](https://coinsandscrolls.blogspot.com/2017/06/osr-tomb-of-serpent-kings-megapost.html)), CC BY-NC-SA. Adaptada a Mazmorreo. Más detalle en [NOTICE.md](NOTICE.md).

## Tipografías

- **Marcellus SC**, de Brian J. Bonislawsky (Astigmatic), con nombre reservado «Marcellus» ([Google Fonts](https://github.com/google/fonts/tree/main/ofl/marcellussc)). SIL Open Font License 1.1.
- **Barlow Semi Condensed**, de The Barlow Project Authors ([jpt/barlow](https://github.com/jpt/barlow)), pesos Regular, Italic, SemiBold y Bold. SIL Open Font License 1.1.

## Iconos

- **Material Design Icons** de [Pictogrammers](https://pictogrammers.com/), vía `@mdi/js`. Apache 2.0.

## Ilustraciones

- Generadas con ChatGPT (OpenAI) a partir de indicaciones del proyecto, y seleccionadas, corregidas y recortadas a mano. Licencia en [LICENSE-CONTENIDO.md](LICENSE-CONTENIDO.md).
- **Animaciones de magia, curación y críticos** (`assets/img/vfx_*.webp`):
  - Fuego, frío, relámpago, trueno, radiante, necrótico, fuerza, curación y crítico: efectos de muestra de [Effekseer](https://github.com/effekseer/Effekseer) (FireBall, CosmicMist, LightningStrike, Sword_Storm, Benediction, BloodLance y PhantasmMeteor_Single de Pierre; MagicHeal1 de NextSoft; electric_dust de AndrewFM), CC0. Grabados en fotogramas de 192 px con el motor de Effekseer (MIT).
  - Veneno, ácido y psíquico: [RPG VFX Pack](https://opengameart.org/content/rpg-vfx-pack) de System G6 (Qoma), CC0. Hojas reducidas a fotogramas de 128 px (96 px la psíquica).

## Música, ambientes y efectos de sonido

Todo el audio está en `android/app/src/main/res/raw/`, convertido a OGG, recortado y con el volumen igualado, sin carátulas ni etiquetas.

### Música

Las diez pistas (`mus_principal`, `mus_pueblo`, `mus_combate`, `mus_minas`, `mus_bosque`, `mus_montana`, `mus_isla`, `mus_jefe`, `mus_victoria` y `mus_derrota`) se crearon con [Suno](https://suno.com) en su plan gratuito. `mus_combate` es «Ancient Menace», `mus_bosque` «Deep Dark Forest», `mus_isla` «Mist at Dusk», `mus_victoria` «The Iron Cathedral» (desde el segundo 27,5) y `mus_derrota` «The Fall of the Dark King» (desde el segundo 5).

**Excepción a las licencias del proyecto.** Según las condiciones de Suno, estas pistas pertenecen a Suno y solo se pueden usar sin fines comerciales y citando a Suno. Por eso **no** van con la licencia CC BY-NC-SA 4.0 ni con la MIT del proyecto:

- Se incluyen solo para que Mazmorreo, que es y será siempre gratuito y sin anuncios, tenga su música.
- No se pueden reutilizar fuera de Mazmorreo ni en una versión con fines comerciales.
- Si haces una versión derivada del juego, sustitúyelas o comprueba antes las condiciones de Suno.

**Música de demostración (cuarta aventura).** Las pistas `mus_arenaroja` y `mus_tumba` también se crearon con Suno en su plan gratuito y se tratan igual que las anteriores. Son provisionales: sirven para ambientar el juego mientras se busca música definitiva.

### Ambientes

| Archivo | Origen | Autor | Licencia |
| --- | --- | --- | --- |
| `amb_lava_cave` | [Ambience pack](https://freesound.org/people/yewbic/packs/2122/) (ambience01) | yewbic | CC0 |
| `amb_forest_day` | [Nature Sounds Pack](https://opengameart.org/content/nature-sounds-pack) (AmbientNatureOutside) | Antoine Goumain | CC BY 4.0 |
| `amb_waterfall` | [Nature Sounds Pack](https://opengameart.org/content/nature-sounds-pack) (Stream01, en bucle) | Antoine Goumain | CC BY 4.0 |
| `amb_olas` | [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves) (wave_01 a wave_04, encadenadas en bucle) | jasinski | CC0 |

### Efectos

| Archivos | Origen | Autor | Licencia |
| --- | --- | --- | --- |
| `sfx_door_wood_open`, `sfx_chest_open_02`, `sfx_coins_pouch` | [RPG Audio](https://kenney.nl/assets/rpg-audio) | Kenney | CC0 |
| `sfx_punch`, `sfx_explosion_big`, `sfx_steps_grass`, `sfx_steps_stone` | [Impact Sounds](https://kenney.nl/assets/impact-sounds) | Kenney | CC0 |
| `sfx_click_soft`, `sfx_confirm`, `sfx_error`, `sfx_heal` | [Interface Sounds](https://kenney.nl/assets/interface-sounds) | Kenney | CC0 |
| `sfx_dado` | [Casino Audio](https://kenney.nl/assets/casino-audio) | Kenney | CC0 |
| `ui_victoria`, `ui_victoria_corta`, `ui_nivel`, `ui_objeto`, `ui_derrota` | [Music Jingles](https://kenney.nl/assets/music-jingles) (pizzicato) | Kenney | CC0 |
| `sfx_fireball`, `sfx_ice_spell`, `sfx_monster_growl`, `sfx_slime`, `sfx_coin_pickup`, `sfx_chest_open_01` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | CC0 |
| `sfx_sword_hit_shield`, `sfx_arrow_shot`, `sfx_potion_drink` | [Fantasy Sound Effects (Tinysized SFX)](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx) | Vehicle (Jan Schupke) | CC0 |
| `sfx_sword_swing`, `sfx_lightning`, `sfx_unsheathe`, `sfx_bite`, `sfx_shade`, `sfx_giant`, `sfx_beast`, `sfx_wolf`, `sfx_spell` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | artisticdude | CC0 |

## Librerías

React Native, React, React Native Web, Zustand, MMKV, react-native-sound, react-native-svg, React Native Skia, Vite y sus dependencias, con licencias MIT, ISC, BSD y Apache 2.0. La lista completa está en `package-lock.json`.
