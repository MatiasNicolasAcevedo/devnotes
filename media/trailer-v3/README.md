# Tráiler v3 de escritorio

Composición [HyperFrames](https://hyperframes.heygen.com) de 46 s en 16:9 (1920×1080) con música sintetizada y sin locución. Actualiza el [tráiler v2](../trailer-v2/README.md) a la interfaz posterior a S-118, por pedido del dueño del 2026-12-03 en [T-110](../../docs/tasks/T-110-refresh-product-videos.md): «que mantenga la misma adrenalina […], solamente que lo dejes actualizado».

Conserva de la v2 la paleta, la tipografía (Space Grotesk y Roboto Mono), el logo, el gancho, el cierre, la música a 120 BPM y los cortes de 4 s. Cambia el contenido: barra superior actual con Demo, pestañas de notas, barra de íconos del editor único, Control S, Historial con comparación y restauración, la vista de teléfono actual y la tarjeta «Historial de 15 días». La v2 queda intacta.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Composición raíz, `data-duration="46"`, una línea de tiempo GSAP determinista |
| `scripts/make-soundtrack.mjs` | Banda sonora determinista: la música de la v2 y los efectos de los bloques nuevos, en `assets/soundtrack.wav` |
| `package.json` | Scripts con HyperFrames fijado en `0.9.37`, la misma versión que la v1 y la v2 |
| [`STORYBOARD.md`](STORYBOARD.md) | Timecodes, gesto visible, función demostrada y evidencia de cada rótulo |

La banda sonora, los renders y las cachés de `.hyperframes/` se generan en local y están en `.gitignore`.

## Reproducir

Requiere Node 24 y conexión para el primer `npx`, que descarga HyperFrames y su Chrome. La composición carga Space Grotesk y Roboto Mono desde Google Fonts y GSAP 3.15.0 desde jsDelivr, igual que la v2.

```bash
cd media/trailer-v3
npm run check    # regenera assets/soundtrack.wav y ejecuta lint, runtime, layout, motion y contraste
npm run render   # regenera la banda y escribe renders/devnotes-trailer-v3-16x9.mp4
cd renders
ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json devnotes-trailer-v3-16x9.mp4
```

`npm run dev` abre la vista previa interactiva. Para revisar fotogramas sueltos: `npx --yes hyperframes@0.9.37 snapshot --at 7.6,14.9,16.6,28.95,36.9`.
