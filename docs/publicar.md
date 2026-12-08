# Publicar

Es una web estática: sube **el contenido de `public/`** a cualquier hosting, ya sea por FTP, desde el panel de tu proveedor o con un servicio de páginas estáticas. No hay nada que compilar.

Para generar un ZIP listo para subir:

```bash
python tools/build-zip.py
```

Queda en `dist/portfolio-3d.zip`.

## Después de subir

- Usa HTTPS.
- Si tu hosting o CDN guarda archivos en caché, púrgala tras cada cambio.
- Si publicas en un subdominio y tu DNS está en otro proveedor, crea el registro allí.

## Lista de comprobación

- [ ] No queda ningún `example.com` ni «Tu Nombre».
- [ ] Los enlaces de los proyectos abren lo que deben.
- [ ] La imagen para compartir se ve bien.
- [ ] Probado en un teléfono real.
- [ ] Revisadas las condiciones de los audios y del modelo 3D que uses.
