# Publicación en YouTube

Textos y archivos del tráiler v3 de escritorio y de la demo narrada de [T-110](../../docs/tasks/T-110-refresh-product-videos.md), que reemplazan a los de T-095 y T-096. Los videos no se versionan porque YouTube los aloja y se regeneran desde las fuentes. Las miniaturas sí se versionan en [`youtube/`](youtube/), en JPG livianos, para usarlas como portada en la página Demo.

## Publicados

Subidos por el dueño el 2026-12-03. Los enlaces de noviembre (`-xhokMtK-Hw` y `XAIHdmHAhA0`) se borraron de YouTube. La página `/demo` los toma de `client/src/features/demo/videos.ts`.

| Video | Enlace | ID | Embed sin cookies | Portada |
|---|---|---|---|---|
| Tráiler | https://youtu.be/R4tetK-o4qU | `R4tetK-o4qU` | `https://www.youtube-nocookie.com/embed/R4tetK-o4qU` | [`youtube/miniatura-trailer.jpg`](youtube/miniatura-trailer.jpg) |
| Demo | https://youtu.be/vudm1yDf_rY | `vudm1yDf_rY` | `https://www.youtube-nocookie.com/embed/vudm1yDf_rY` | [`youtube/miniatura-demo.jpg`](youtube/miniatura-demo.jpg) |

## Archivos locales

| Video | Archivo | Miniatura (1280×720) | Subtítulos |
|---|---|---|---|
| Tráiler | `media/trailer-v3/renders/devnotes-trailer-v3-16x9.mp4` (46 s) | `media/demo/youtube/miniatura-trailer.jpg` | Sin locución |
| Demo | `media/demo/build/demo.mp4` (7:20) | `media/demo/youtube/miniatura-demo.jpg` | `media/demo/build/demo.es.srt`, español |

El tráiler vertical para redes (`media/demo/build/trailer-redes.mp4`, 38,7 s, subtítulos quemados) no se subió a YouTube.

Las miniaturas se regeneran con `node media/demo/scripts/thumbs.mjs`, que además deja un PNG en `media/demo/build/youtube/`.

Para la demo conviene subir `demo.mp4` y cargar `demo.es.srt` como subtítulos en español, porque así se pueden activar y desactivar. `demo-subtitulado.mp4` queda como copia con subtítulos quemados.

## Tráiler

**Título.** DevNotes · Tráiler: tus notas, todo en un mismo lugar

**Descripción.**

```text
DevNotes es tu cuaderno de trabajo de cada día: tus notas, tus ideas y tu trabajo, todo en un mismo lugar. Abrís tus notas en pestañas, escribís con líneas numeradas y autoguardado, y guardás versiones que podés comparar y restaurar desde el Historial. Pasás una captura o una nota de voz a texto, ordenás con títulos, listas, casillas y bloques de código, y consultás un fragmento con IA sin salir de tus notas.

Funciona en escritorio y en el teléfono, separa Trabajo y Personal, y te deja exportar e importar tus datos en Excel.

Demo completa, paso a paso: https://youtu.be/vudm1yDf_rY

Música original sintetizada para este tráiler. Datos y cuentas de prueba.
```

## Demo

**Título.** DevNotes · Demo completa: todas las funciones paso a paso

**Descripción.** Los capítulos salen de las marcas de la grabación del 2026-12-03.

```text
Recorrido completo por DevNotes, narrado y con subtítulos en español. Empieza en una cuenta vacía y termina recuperando todo lo creado en otra cuenta.

Capítulos
0:00 Ingreso y espacios Trabajo/Personal
0:50 Notas en pestañas: escribir, enlazar y separar
2:01 Versiones e Historial: guardar, comparar y restaurar
2:49 Referencias y lectura al lado
3:27 Un solo editor: títulos, listas, negrita y código
4:12 Voz: grabar, transcribir y guardar
4:34 Imagen: de una captura a texto
4:55 IA: proveedor, fragmento y respuesta
5:33 Respaldo: exportar e importar en Excel
6:40 En el teléfono

La demo usa cuentas, datos y proveedores de prueba.
Voz: Sofía, generada con ElevenLabs. Música original sintetizada para este recorrido.

Tráiler: https://youtu.be/R4tetK-o4qU
```
