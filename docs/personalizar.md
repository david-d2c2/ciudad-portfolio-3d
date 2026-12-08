# Personalizar

## El contenido: `public/site.json`

| Campo | Qué es |
|---|---|
| `title` | Nombre que se ve arriba a la izquierda |
| `intro.heading`, `intro.text` | Pantalla de entrada |
| `greeting.say`, `greeting.audio` | Saludo del androide al entrar |
| `accent` | Color principal |
| `banner` | Dos líneas para el dirigible |
| `projects` | Un objeto por edificio, hasta 9 |

Cada proyecto:

```json
{
  "name": "Proyecto Alfa",
  "category": "Automatización",
  "description": "Texto para la versión sin 3D.",
  "say": "Lo que cuenta el androide.",
  "audio": "audio/alfa.mp3",
  "shot": "shots/alfa.jpg",
  "icon": "gears",
  "color": "#E4685D",
  "url": "https://example.com/",
  "linkLabel": "Ver proyecto",
  "main": false
}
```

- `icon`: `star`, `chat`, `gears`, `megaphone`, `play`, `agents`, `cap` o `qr`.
- `main: true` convierte el edificio en la torre principal.
- `url` debe empezar por `http://` o `https://`. Sin ella aparece «Enlace pendiente».
- `audio`, `shot` y `linkLabel` son opcionales.

## Capturas

Imágenes de 768×480 en `public/shots/`. Los SVG de ejemplo se pueden sustituir por JPG, PNG o WebP.

## Voz

Graba o genera un MP3 por proyecto, uno más para el saludo, déjalos en `public/audio/` y apunta a ellos desde `audio`. Conviene que `say` diga lo mismo que la grabación, porque es el texto de los subtítulos.

Si usas un servicio de voz sintética, comprueba que tu plan permite publicar los audios.

## Metadatos: `public/index.html`

`site.json` no llega a los buscadores ni a las redes sociales al compartir. Cambia en `index.html`:

- `title`, `description`, `canonical`, `author` y las etiquetas `og:`.
- El bloque `application/ld+json`.
- La lista `plain-list`, que es la copia en texto de tus proyectos.

Cambia también `og.jpg` (1200×630), `favicon.svg`, `apple-touch-icon.png`, `robots.txt` y `sitemap.xml`.

## El personaje

Todo está en `public/avatar.js`; la cara, en `public/face.js`. Para usar otro modelo, cambia `MODEL_URL` y ten en cuenta que el código mueve los huesos de un esqueleto de Mixamo.
