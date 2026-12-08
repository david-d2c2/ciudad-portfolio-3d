# Cómo está hecho

![La ciudad al entrar](ciudad.jpg)

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `main.js` | Interfaz, voz y subtítulos, cámara, viajes del androide |
| `city.js` | Ciudad: manzanas, edificios, calles y tráfico |
| `emblems.js` | Emblemas de las azoteas |
| `sky.js` | Luna, estrellas, tráfico aéreo y dirigible |
| `avatar.js` | El androide y sus movimientos |
| `face.js` | Cabeza y expresiones |
| `party.js` | Focos y fuegos del baile |
| `music.js` | Música con Web Audio |
| `style.css` | Interfaz y adaptación a móvil |
| `site.json` | Contenido |

## Técnicas

- **three.js** mediante `importmap`, sin empaquetador.
- La ciudad no usa luces: el sombreado va dentro de los shaders, lo que abarata el dibujo en móvil.
- Un pase de resplandor (`UnrealBloom`) que solo afecta a lo más brillante: ventanas, farolas y emblemas.
- El cuerpo es el modelo Xbot. Sus animaciones no incluyen señalar ni saludar, así que los brazos se orientan por código; como no tiene cara, lleva una cabeza propia.
- La boca y los subtítulos siguen al audio, o a un temporizador cuando no hay grabación.
- three.js se carga de forma diferida: si falla, quedan los proyectos en texto.

## Decisiones

**Voz grabada, no generada al momento.** Un portfolio dice cosas que ya están escritas: así no hay servidor, claves ni coste por visita.

**Un androide en lugar de un avatar personal.** No requiere fotos ni servicios externos y encaja con la ciudad.

**El contenido separado del código.** Cambiar de proyectos no obliga a tocar JavaScript.

**La atención en los proyectos.** Los edificios de relleno están atenuados.

**Botones grandes en móvil.** Una rejilla que se recoge en un solo botón al abrir un proyecto.

## Cómo se trabajó

En iteraciones cortas sobre lo visible: construir, mirarlo en el navegador, opinar y corregir. Primero un prototipo con formas simples, después la ciudad, la voz, la estética de atardecer, el personaje y, al final, móvil y publicación.
