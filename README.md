# Portfolio en 3D: una ciudad, un androide y tus proyectos

![Ciudad en 3D al atardecer con un edificio por proyecto](docs/portada.jpg)

Una plantilla de portfolio en la que cada proyecto es un edificio. El visitante elige uno, un androide vuela hasta allí y lo presenta con subtítulos y, si quieres, con tu propia grabación.

**Demo con contenido real:** <https://3d.davidcaraballo.es/>

![El androide viaja de un proyecto a otro](docs/demo.gif)

## Qué incluye

- Ciudad generada por código: hasta 9 proyectos, cada uno con su silueta, color y emblema, y una pantalla con tu captura.
- Androide que vuela, señala, gesticula, pasea y de vez en cuando baila con focos y fuegos artificiales.
- Voz grabada opcional con subtítulos. Sin grabaciones, los subtítulos avanzan solos.
- Música sintetizada en el navegador, sin archivos.
- Versión en texto si no hay 3D o JavaScript, y control de sonido y movimiento.
- Diseño propio para móvil.
- Todo el contenido en un único archivo: `public/site.json`.

Sin framework, sin compilación y sin servidor: HTML, CSS y JavaScript con [three.js](https://threejs.org/).

## Empezar

```bash
git clone https://github.com/david-d2c2/ciudad-portfolio-3d.git mi-portfolio
cd mi-portfolio
python -m http.server 8000 --directory public
```

Abre <http://localhost:8000>. Hace falta un servidor local porque abrir `index.html` con doble clic no carga los módulos, y conexión a internet porque three.js y el modelo del androide llegan desde una CDN.

## Hazlo tuyo

1. Edita `public/site.json` con tu nombre y tus proyectos.
2. Cambia las capturas de `public/shots/`.
3. Revisa los metadatos de `public/index.html` y súbelo.

| Guía | Para qué |
|---|---|
| [Personalizar](docs/personalizar.md) | Textos, capturas, colores, emblemas y voz |
| [Publicar](docs/publicar.md) | Subirlo a tu hosting y lista de comprobación |
| [Cómo está hecho](docs/como-esta-hecho.md) | Archivos, técnicas y decisiones |

<img src="docs/movil.jpg" alt="Vista en móvil con la ciudad y una rejilla de botones" width="280">

## Estado

Probado en Chrome, en escritorio y emulando un móvil. Antes de publicar el tuyo, pruébalo en un teléfono real y en Safari o Firefox.

## Créditos

Creado por [David Caraballo](https://davidcaraballo.es/), con la colaboración de:

- **Claude** (Anthropic)
- **GLM** (Z.ai)

De terceros: [three.js](https://github.com/mrdoob/three.js) (licencia MIT) y el modelo **Xbot** de [Mixamo](https://www.mixamo.com/) (Adobe), que se carga desde los ejemplos de three.js y no se distribuye en este repositorio.

## Licencia

[MIT](LICENSE) para el código de este repositorio. El modelo del androide y three.js conservan sus propias condiciones.
