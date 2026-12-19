# Sistema tipográfico de Mazmorreo

Auditoría sobre master del 19-12-2026 (c9c30025): cinco aventuras, React Native Android y React Native Web. No se trata de un WebView. Ambas plataformas usan los TTF ya empaquetados; no se descargan fuentes de terceros.

## Hallazgos

- `src/theme.ts`: centralizaba familias pero no tamaños ni interlineados. `F.titleBold` era en realidad Marcellus SC regular.
- `src/screens/Menu.tsx`: `delInput` forzaba negrita sobre Marcellus, que no tiene esa variante. Renombrar, restaurar y borrar mezclaban tamaños y espaciado inline.
- `src/ui/kit.tsx`: botón pequeño dibujado a 14 pero calculado a 13. El combate dependía de tamaños ajustables y debía conservar el ajuste.
- `src/screens/Combat.tsx`, `Explore.tsx`, `src/ui/Card.tsx`: texto compacto de HUD, detalles, fichas y ayudas mezclaba escalas. Los rótulos del campo y las cifras sobre ilustraciones necesitan excepciones por espacio.
- `src/ui/Settings.tsx`, `LogModal.tsx`, `Overlays.tsx`, `Escena.tsx`, `FeatPicker.tsx`, `DadosMarcados.tsx`: títulos de ventana entre 16 y 22; interlineado irregular de párrafos y explicaciones.
- `src/screens/Town.tsx`: dos etiquetas del selector de personaje no indicaban familia; diario con sobreescrituras de tamaño. `Galeria.tsx`, `ComoFunciona.tsx` y `FichaObjeto.tsx` tampoco utilizaban una escala compartida.
- `web/style.css`: los alias concretos de negrita, seminegrita y cursiva declaraban variantes distintas de su uso (por nombre de archivo) en React Native. El menú HTML repetía los estilos.
- `web/presentacion/estilo.css`: Marcellus con peso 700 y Barlow con peso 500 inexistentes; múltiples tamaños de presentación duplicados. Se mantiene una escala editorial responsive independiente del HUD.

## Reglas y uso

| Rol en `TYPE` | Tamaño/interlineado lógico | Familia |
| --- | --- | --- |
| display | 38/46 | Marcellus SC |
| screenTitle | 22/28 | Marcellus SC |
| modalTitle | 20/26 | Marcellus SC |
| sectionTitle / smallTitle | 16/21 y 14/18 | Marcellus SC |
| narrative | 18/24 | Barlow regular |
| body / reading / caption | 16/22, 14/20, 13/18 | Barlow regular |
| bodyEmphasis / readingEmphasis / captionEmphasis | mismo tamaño que el texto | Barlow seminegrita |
| bodyStrong | 16/22 | Barlow negrita real (énfasis fuerte) |
| subtitle / hint | 16/22 y 13/18 | Barlow cursiva real |
| button / buttonSmall | 17/22 y 14/18 | Marcellus SC |
| HUD texto / registro | 12/15 y 13/17 | Barlow regular o seminegrita |
| micro | 11/14 | Barlow |
| rótulos de posiciones (divider / dividerCompact) | 11/13 y 9/11 | Marcellus SC |
| números animados de daño, curación y estados | dinámicos según carta | Marcellus SC |
| statValue / statLarge | 18/24 y 20/26 | Barlow seminegrita |

`TYPE_FIT` contiene las excepciones dependientes del ancho, la geometría de cartas, los nombres largos y los botones de combate. Se conservan las fórmulas de ajuste, alturas de las franjas, colores e iconos. Los números de dados dibujados en SVG siguen en unidades de su viewBox (no son texto de lectura). Se conserva el espaciado especial de la confirmación OK y los carteles animados. La sintaxis de uso es `{ ...TYPE.body, color: C.text }`; una sección real puede usar `heading(2)` para el lector de pantalla y el nivel HTML. Para resaltar dentro de una frase, `TYPE.inlineEmphasis` cambia sólo el TTF, hereda el tamaño.

El menú HTML de la web consume los tokens del tema mediante variables CSS. La página de presentación posee variables editoriales propias y fallbacks Georgia/Arial; no impone su escala a la app. Sin fuentes externas, sin cambios de lógica o contenidos de aventuras.

## Comprobar antes de publicar APK

- Menú, guardados (nombre largo, restaurar y borrar), creación de héroe, ajustes y créditos.
- Pueblo, diario, inventario, ficha, galería, exploración, diálogo, avisos, modal de encuentro.
- Combate en 320, 360, 390 px y apaisado: nombres de carta, PG/CA, rótulos de vanguardia/retaguardia, acciones de una o dos líneas, registro, iniciativa y resultados.
- Probar aumento de tamaño de fuente de Android; no desactivar el escalado del sistema. El juego incluye interfaces deliberadamente compactas que deben revisarse visualmente en dispositivo real.
- Comprobar carga local de los cinco TTF y ausencia de desbordamientos. Un build web no sustituye la comprobación en un APK instalado.

### Revisión del 20-12-2026
Comparado con `da73a730` (antes del cambio de fuentes `490acaaa` del sábado 19) y con `c9c30025` (antes de la auditoría). Los títulos históricos en Cinzel se siguen asignando a Marcellus SC. Los nombres de posiciones tenían Cormorant Garamond Bold; pasan explícitamente a los tokens ornamentales de Marcellus SC para recuperar su carácter de título. Los números de daño, curación y los avisos sobre las cartas mantienen la familia de títulos (sin negrita simulada), y la información corriente conserva Barlow.
