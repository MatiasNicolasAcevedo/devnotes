# Demo narrada y tráiler para redes de DevNotes

Dos cortes en español con la voz de Sofía (ElevenLabs, `h60rOzgfLmYsntfqgGu2`, modelo `eleven_turbo_v2_5` con acento es-AR, aprobada por el dueño en [T-096](../../docs/tasks/T-096-narrated-demo.md#confirmación-del-dueño-al-reviewer)), música de fondo sintetizada y subtítulos. Son los entregables de [T-110](../../docs/tasks/T-110-refresh-product-videos.md), sobre la interfaz posterior a S-118 (aplicación congelada en `main` `9ef8006`, último cambio de código `113380b`):

- **Demo narrada** horizontal 1920 × 1080: recorrido completo, `build/demo.mp4`.
- **Tráiler compacto para redes** vertical 1080 × 1920, de 30 a 45 s: pestañas, escritura, versión e Historial en el teléfono, `build/trailer-redes.mp4`.

Ambos se graban sobre la aplicación real en el stack E2E propio, con cuentas ficticias distintas por corte, el proveedor OIDC de prueba y los dobles de Groq, OCR.space y los proveedores de IA. No usan datos reales ni Google real.

## Archivos

| Archivo | Qué es |
|---|---|
| [`script.json`](script.json) | Guion editable de la demo: capítulos y escenas con ID estable, ruta, gesto, diálogo, resultado y pausa |
| [`trailer.json`](trailer.json) | Guion editable del tráiler, con el mismo formato |
| [`GUION.md`](GUION.md) y [`STORYBOARD-REDES.md`](STORYBOARD-REDES.md) | Versiones legibles generadas, con tiempos previstos y finales |
| [`MATRIZ.md`](MATRIZ.md) | Función → escena → acción → resultado visible, y exclusiones por entorno |
| [`YOUTUBE.md`](YOUTUBE.md) | Enlaces, textos y capítulos de la publicación de T-110 en YouTube, hecha por el dueño el 2026-12-03, con las miniaturas de T-096 reutilizadas |
| [`../../e2e/tests/demo-tour.spec.ts`](../../e2e/tests/demo-tour.spec.ts) | Los dos recorridos. Sin ritmo son E2E funcionales; con ritmo graban cuadros y marcas |
| `scripts/cuts.mjs` | Entradas, salidas y formato de cada corte (`--cut demo` o `--cut trailer`) |
| `scripts/voice.mjs` | Voz: verificación de la voz y el saldo, muestra, un clip por escena con caché y alineación por carácter |
| `scripts/pacing.mjs` | Ritmo por escena: duración real del clip vigente o estimación para el ensayo en silencio |
| `scripts/capture.sh` | Captura de un corte en el stack E2E propio y copia de cuadros y marcas a `build/` |
| `scripts/make-music.mjs` | Música de fondo determinista, misma armonía y timbres del tráiler v2, más lenta y sin batería marcada |
| `scripts/montage.mjs` | Montaje: video a 30 fps, voz, música atenuada bajo la voz, SRT y subtítulos |
| `scripts/guion.mjs` | Regenera `GUION.md` o `STORYBOARD-REDES.md` |
| `scripts/thumbs.mjs` y `scripts/thumb.html` | Generan las miniaturas de YouTube. Son las de T-096, reutilizadas sin cambios en la publicación de T-110 |
| [`youtube/`](youtube/) | Miniaturas versionadas en JPG de la publicación de T-110, reutilizadas de T-096; también son las portadas de `/demo` |

Lo generado queda en `build/` y está en `.gitignore`: clips de voz, capturas, música, mezclas y videos.

## Captura de cada corte

- **Demo**: `page.screencast` a 1280 × 720 CSS, escalado a 1920 × 1080 como en T-096, con tarjetas de capítulo y cursor dibujado.
- **Tráiler**: viewport de teléfono de 432 × 768 CSS a DPR 2,5. El screencast de Playwright y el de Chromium entregan cuadros del tamaño CSS, así que el tráiler toma capturas sucesivas por CDP (`Page.captureScreenshot` con el clip escalado), a unos 9 cuadros por segundo y 1080 × 1920 reales. Las tarjetas de apertura y cierre van en el DOM y el cursor es un punto de toque. La preparación (ingreso y tres pestañas con datos ficticios) ocurre antes de empezar a grabar.

## Reproducir

Desde Git Bash, con Docker Desktop, Node 24 y ffmpeg, en la raíz del repositorio. `voice.mjs` toma la clave de `ELEVENLABS_API_KEY` del entorno o, si falta, solo esa línea del `.env` de la raíz, que Git ignora. Nunca la imprime ni la escribe. En la biblioteca pública la voz se llama «Sofía»; en el espacio del dueño figura como «Delfina…», y `check` valida el nombre público. `capture.sh` usa `COMPOSE_ENV_FILES=.env.example` si no se indica otro.

```bash
cd media/demo
node scripts/voice.mjs check                 # voz = Sofía, plan y saldo; no consume caracteres
node scripts/voice.mjs clips                 # demo: un clip por escena; reusa los del mismo texto y voz
node scripts/voice.mjs clips --cut trailer   # tráiler
cd ../..
# Tráiler para redes (unos 4 minutos)
bash media/demo/scripts/capture.sh trailer
node media/demo/scripts/montage.mjs --cut trailer   # build/trailer-redes.mp4 (subtítulos quemados), trailer-redes-limpio.mp4 y trailer-redes.es.srt
node media/demo/scripts/guion.mjs --cut trailer
# Demo narrada (unos 10 minutos)
bash media/demo/scripts/capture.sh demo
node media/demo/scripts/montage.mjs --burn          # build/demo.mp4, demo.es.srt y demo-subtitulado.mp4
node media/demo/scripts/guion.mjs
# Verificación
for f in media/demo/build/trailer-redes.mp4 media/demo/build/demo.mp4; do ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json "$f" || exit; done
for f in media/demo/build/trailer-redes.es.srt media/demo/build/demo.es.srt; do ffprobe -v error -show_packets -select_streams s -show_entries packet=pts_time,duration_time -of csv "$f" || exit; done
```

Sin clips de voz, `capture.sh` y `montage.mjs` arman el ensayo en silencio con tiempos estimados. Un clip cuyo texto ya no coincide con el guion no se usa. Si se agota el saldo, `voice.mjs clips` se detiene en la escena pendiente; `node scripts/voice.mjs plan` informa qué falta y la misma orden retoma desde ahí.

Los dos recorridos funcionales, sin grabar, corren con `COMPOSE_ENV_FILES=.env.example bash scripts/e2e.sh --grep "demo tour" --project desktop`.
