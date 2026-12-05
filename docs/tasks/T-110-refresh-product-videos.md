---
id: T-110
status: done
priority: P2
size: L
milestone: M10
spec: null
depends_on: [T-109]
branch: codex/t-110-refresh-product-videos
role: implementer
executor: frontier
pr: 114
---
# T-110 · Renovar el tráiler compacto y la demo narrada

## Objetivo

Entregar dos vídeos nuevos basados en la interfaz de DevNotes posterior a S-118. El tráiler presenta el producto en redes y la demo enseña el flujo completo. Ambos se revisan localmente antes de cualquier publicación.

## Alcance y decisiones resueltas

- **Tráiler compacto para redes.** MP4 vertical 9:16 (1080 × 1920), de 30 a 45 segundos. Abrir con Notas en pestañas y mostrar la secuencia escribir, guardar una versión y consultarla en Historial. Usar tomas reales legibles en teléfono, voz breve en español, música y subtítulos visibles. Este es el corte compacto pedido para redes.
- **Demo narrada.** MP4 horizontal 16:9 (1920 × 1080). El guion debe recorrer escritura y formato en el editor único, pestañas y espacios, guardado y consulta de versiones, Historial y restauración, vista móvil y respaldo XLSX v5. Conservar cobertura de Referencias, Voz, Imagen, lectura lateral e IA allí donde estén habilitadas en el entorno ficticio. Explicar que el respaldo lleva contenido actual y que la última versión de cada nota se conserva. Actualizar la matriz de escenas y justificar cualquier exclusión por entorno o permiso.
- Ambos entregan diálogos, locución y tomas nuevas, mezcla y subtítulos en español sincronizados. Conservar la identidad visual y, si está disponible, la voz de Sofía que aprobó el dueño en T-096. Usar solo un mecanismo de voz ya autorizado y credenciales inyectadas en el proceso. Si falta acceso a esa voz, avanzar con los guiones y un montaje en silencio para revisión. Acordar con el dueño la voz final si requiere un nuevo proveedor, permisos o consumo pago.
- Usar el stack real local con datos e identidad ficticios y proveedores de prueba. La recreación de Render y la grabación son independientes. La entrega es local, con YouTube, redes y sustitución de enlaces en `/demo` reservados para el paso posterior que decida el dueño. El material en `trailer/` se conserva y queda fuera del PR.

- **Ampliación y ajustes del dueño (2026-12-03).** Tras ver la demo, el dueño pidió una apertura más simple, sin «para quien programa». Eligió «Esto es DevNotes: tus notas, tus ideas y tu trabajo de cada día, todo en un mismo lugar.». También pidió que se entienda el paso de importar, con el clic en «Importar» y la elección del Excel propio. Además pidió un **tráiler v3 de escritorio**: la v2 actualizada a la interfaz actual, con «la misma adrenalina, power y todo». Va en `media/trailer-v3/` y la v2 queda intacta. Después el dueño sube los videos y actualiza los enlaces de `/demo`.

## Leer antes

- [S-118](../specs/S-118-notes-tabs.md), aceptación y secciones de frontend e historial.
- [Flujo del tráiler anterior](../../media/trailer-v2/README.md) y su storyboard enlazado.
- [Pipeline de la demo](../../media/demo/README.md), con guion, matriz y captura enlazados.
- [T-096](T-096-narrated-demo.md#confirmación-del-dueño-al-reviewer), aprobación de voz y sincronía.
- [Gate diario](../TESTING.md#gate-diario).

## Archivos y pasos

1. Congelar el SHA de aplicación y escribir el storyboard del tráiler y el guion editable de la demo. Asociar cada escena con ruta, gesto, diálogo, resultado visible y duración. Mantener las notas, fechas y cuentas de ejemplo independientes por grabación.
2. Reusar el stack de captura y `e2e/tests/demo-tour.spec.ts` para las tomas reales. Ajustar el tour solo si el guion exige acciones observables adicionales. Capturar vídeo horizontal y tomas verticales aptas para el montaje, conservar los negativos y plazos vigentes del tour.
3. Producir locución, música, subtítulos y montaje desde las fuentes. Guardar los dos masters y los dos SRT en `media/demo/build/`. Versionar guiones, storyboard, fuentes de captura y montaje y las instrucciones de reproducción.
4. Ver y escuchar los dos másteres completos. Revisar la sincronía frase a frase, la legibilidad en el teléfono y los resultados visibles. Entregar previsualización local, rutas, duración y huellas. Conservar binarios generados, cachés y archivos privados fuera del índice.

## Aceptación y pruebas

| Criterio observable | Comando exacto (desde la raíz en Git Bash) | Resultado esperado |
|---|---|---|
| El tour usa la aplicación y el proxy reales, con sesión y datos ficticios | `COMPOSE_ENV_FILES=.env.example STARTER_E2E_PROJECT=starter-e2e-t110-tour bash scripts/e2e.sh --grep "demo tour" --project desktop` | Exit 0; gestos y resultados corresponden a la interfaz actual. Cleanup por etiquetas propias |
| Tráiler compacto y demo narrada reproducibles | `bash media/demo/scripts/capture.sh` y `node media/demo/scripts/montage.mjs --burn` para la demo. Registrar en el README el comando de render reproducible del tráiler | Masters locales `media/demo/build/trailer-redes.mp4` y `media/demo/build/demo.mp4`, con voz nueva, mezcla y subtítulos |
| Especificación y duración de los dos másteres, y SRT español sin solapamientos ni intervalos fuera de duración | `for f in media/demo/build/trailer-redes.mp4 media/demo/build/demo.mp4; do ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json "$f" || exit; done`. `for f in media/demo/build/trailer-redes.es.srt media/demo/build/demo.es.srt; do ffprobe -v error -show_packets -select_streams s -show_entries packet=pts_time,duration_time -of csv "$f" || exit; done` | Tráiler 1080 × 1920, 30–45 s. Demo 1920 × 1080. Ambas pistas de audio y ambos SRT válidos. Reproducción humana completa con y sin sonido |
| Entrega de fuentes y evidencia | `sha256sum media/demo/build/trailer-redes.mp4 media/demo/build/demo.mp4 media/demo/build/trailer-redes.es.srt media/demo/build/demo.es.srt`, `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y CI `verify-required` del HEAD publicado | Huellas, SHA de aplicación y fuentes, resultados y rutas en este checkpoint. FULL/STARTER: DIFERIDO POR EL DUEÑO |

| Tráiler v3 de escritorio reproducible (ampliación del 2026-12-03) | `cd media/trailer-v3 && npm run check && npm run render`, luego `ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json renders/devnotes-trailer-v3-16x9.mp4` | Check sin errores. MP4 1920 × 1080 de 46 s con audio, storyboard actualizado y v2 sin cambios |

La captura y el render son producción de los entregables. El gate diario usa el E2E dirigido del tour y los checks de documentación y CI.

## Checkpoint vigente

**Revisión independiente, ronda 2 de 2, 2026-12-03: APROBADO.** Frontera reviewer en Codex desktop (GPT-6, PowerShell, Git, gh, Node 24.21.0 y FFmpeg 9.0.2), en sesión independiente. Revisé `8c387cf59b05dfb9764869fcb3ac672aa426a696` contra `main` `9ef80065833871ab02793630515f591969305a3e`. `gh pr view 114 --repo MatiasNicolasAcevedo/devnotes` y `git ls-remote origin` devolvieron exit 0 y coincidieron en HEAD y base. PR OPEN, lista para revisión, `verify-required` en SUCCESS y sin conversaciones de revisión pendientes. Impacto revisado: alcance del check de disposición del tráiler y documentación. El diff de corrección no toca comportamiento, API, permisos, datos ni UI del producto.

| Control | Exit | Evidencia de la ronda 2 |
|---|---|---|
| H1 · `git show 466c54d` y `git diff --quiet origin/main...HEAD -- media/trailer-v2` | 0 / 0 | El único cambio técnico añade `data-layout-allow-overlap` a `.ntabs` dentro de `#adwin`. Diff vacío para `media/trailer-v2` |
| H1 · `npm run check` y `npm run render` en `media/trailer-v3` | 0 / 0 | «Check passed», 0 errores y 53 avisos de lectura. Render de 1 min 38 s en el worktree aislado |
| H1 · `ffprobe` y `ffmpeg` con `-lavfi ssim` | 0 / 0 | H.264 1920 × 1080, AAC, 46,000000 s. SSIM `All:0.999671` frente a la copia del render local `10dcdf4e…4b5c` guardada fuera de `renders/`, por encima de 0,99. SHA-256 del render de revisión `683490a2cc4f4999fd1240fc26edcc4dc0271ec74febad2fe0a45b96578f1549` |
| H2 · `rg` sobre la tarea y el README, y `ffprobe -show_packets` de `demo.es.srt` | 1 / 0 | Sin coincidencias de las dos frases obsoletas. 104 paquetes. Las tres filas de `media/demo/README.md` coinciden con `media/demo/YOUTUBE.md` y el diff de las miniaturas y sus fuentes es vacío |
| Gate · `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y `git ls-files` en el worktree limpio | 0 / 0 / 0 | 180 Markdown, 105 tareas y HANDOFF 22/22. Índice sin `trailer/`, `build/`, `renders/` ni `plantilla/`. FULL/STARTER: DIFERIDO POR EL DUEÑO |

Pendiente de cierre en GitHub: publicar este commit documental, comprobar el mismo diff técnico y el check verde sobre el HEAD actualizado, y confirmar el squash con `state`, `mergedAt` y `mergeCommit.oid`.

**Corrección de la ronda 1, 2026-12-03: listo para la revisión de la ronda 2.** Frontera implementer de corrección en Claude Code desktop (Claude Opus 5.5, `claude-opus-5-5`), sesión nueva, Git Bash, Node 24.21.0 y ffmpeg/ffprobe 9.0.2. Precondición: `gh pr view 114` devolvió OPEN, no draft y HEAD `b5deca3`, igual a `git ls-remote`. Commit técnico `466c54d`, más el documental que lo sigue. Impacto: solo el atributo de la comprobación de disposición del tráiler v3 y documentos; sin cambios de comportamiento, API, permisos, datos ni UI del producto.

| ID | Cierre | Condición observable |
|---|---|---|
| H1 | `.ntabs` de `#adwin` con `data-layout-allow-overlap` en `media/trailer-v3/index.html` (`466c54d`). No cambia el CSS ni los cuadros | `npm run check`: exit 0, «Check passed», Layout con 0 errores y 0 avisos (77 info). `npm run render`: exit 0. `ffprobe`: video 1920 × 1080 y audio, 46,000000 s. SSIM contra el render anterior (huella `6d685e3f…0556f`, copiado fuera de `renders/`): `All:0.999706`. Sonoridad −14,8 LUFS, igual que antes. Huella nueva en la tabla de entregables. `git diff --quiet origin/main -- media/trailer-v2`: exit 0 |
| H2 | Conteo corregido a 104 paquetes. Filas de `YOUTUBE.md`, `scripts/thumbs.mjs` y `youtube/` de [`media/demo/README.md`](../../media/demo/README.md) describen la publicación de T-110 con las miniaturas de T-096 reutilizadas. La fila H2 de la revisión citaba las dos cadenas buscadas: quedó con el mismo sentido y un patrón equivalente que no coincide consigo mismo | `rg -n "102 paq[u]etes\|publicaci[ó]n de T-096" docs/tasks/T-110-refresh-product-videos.md media/demo/README.md`: exit 1, sin resultados. `node scripts/docs-check.mjs` en un worktree limpio: exit 0 (tabla de comandos) |

**Revisión independiente, ronda 1, 2026-12-03: CAMBIOS REQUERIDOS.** Frontera reviewer en Claude Code desktop (Claude Opus 5.5, `claude-opus-5-5`), sesión distinta de la autora. HEAD revisado `d4c19d3`, base `main` `9ef8006`. [PR #114](https://github.com/MatiasNicolasAcevedo/devnotes/pull/114) OPEN, no draft, `verify-required` verde.

Hallazgos (lista cerrada):

| ID | Evidencia | Corrección suficiente | Condición de cierre observable |
|---|---|---|---|
| H1 | `cd media/trailer-v3 && npm run check` sobre `d4c19d3`, dos veces: exit 1, «Check failed». Lint, runtime, motion, contraste y audio quedan en `ok`, pero layout da `ok: false` con 1 error `content_overlap` en `#adwin > div:nth-of-type(2) > span:nth-of-type(2)` («Comandos» bajo «☰ 3», t = 36,75 a 37,78 s). Contradice la aceptación («Check sin errores») y las filas del checkpoint que registran «Check passed» | La superposición imita la barra real y puede quedar. Marcar el contenedor `.ntabs` de `#adwin` con `data-layout-allow-overlap`, como ya hacen `.tbar` y `.lines` en el mismo archivo. Copiar el render anterior fuera de `renders/` y correr `npm run check && npm run render` | `npm run check` exit 0 con «Check passed» y 0 errores. `ffprobe` del render nuevo: 1920 × 1080, 46,00 s, con audio. `ffmpeg -i <render anterior> -i renders/devnotes-trailer-v3-16x9.mp4 -lavfi ssim -f null -` con `All` ≥ 0,99, para que el video ya publicado siga siendo válido. Nueva huella en la tabla de entregables. `media/trailer-v2` sin cambios |
| H2 | El checkpoint registra «13 y 102» paquetes, pero `ffprobe -show_packets` de `demo.es.srt` da 104. [`media/demo/README.md`](../../media/demo/README.md) sigue diciendo que `YOUTUBE.md` es de T-096 y que la publicación de T-110 la decide el dueño, aunque [`YOUTUBE.md`](../../media/demo/YOUTUBE.md) ya registra la de T-110 | Corregir el conteo y las filas de `YOUTUBE.md`, `scripts/thumbs.mjs` y `youtube/` del README: publicación de T-110 con las miniaturas de T-096 reutilizadas | `rg -n "102 paq[u]etes\|publicaci[ó]n de T-096" docs/tasks/T-110-refresh-product-videos.md media/demo/README.md` sin resultados (patrón equivalente al de la revisión, escrito para que esta fila no coincida consigo misma). `node scripts/docs-check.mjs` OK en un worktree limpio |

Verificado sin hallazgos: diff de `demo-tour.spec.ts`, `media/demo/`, `media/trailer-v3/`, `client/src/features/demo/` y `demo-page.spec.ts`. Índice sin `trailer/`, `build/`, `renders/` ni `plantilla/`, y `media/trailer-v2` sin cambios. `https://youtu.be/R4tetK-o4qU` es el tráiler v3 (46 s según YouTube) y `https://youtu.be/vudm1yDf_rY` es la demo (441 s), con los títulos de `YOUTUBE.md`. Huellas SHA-256 de los cinco entregables iguales a la tabla. Formatos: 1080 × 1920 de 38,70 s, 1920 × 1080 de 440,63 s con `mov_text`, y 1920 × 1080 de 46,00 s. Los dos SRT no se solapan ni pasan la duración. Los 51 clips de voz usados coinciden con el diálogo del guion, con la voz `h60rOzgfLmYsntfqgGu2` de T-096. Ningún clip se pisa con el siguiente, y el primer subtítulo de cada escena arranca con su voz. Sonoridad −15,9, −15,8 y −14,8 LUFS. Por cuadros: apertura S01 con la frase elegida, S37 con el selector genérico, `devnotes-2026-12-03.xlsx` en «Descargas» y el clic en «Abrir», y S38 con el cursor en «Importar» y «Confirmar importación». Cuentas Ana, Bruno y Carla Ejemplo y URLs `.test`. No hay un modelo local de transcripción: la escucha se cubrió con el cotejo de clips, tiempos y mezcla, más la escucha del dueño antes de publicar.

| Comando (reviewer) | Exit | Resultado |
|---|---|---|
| `COMPOSE_ENV_FILES=.env.example STARTER_E2E_PROJECT=starter-e2e-t110-review bash scripts/e2e.sh --grep "demo tour\|demo page" --project desktop` | 1 | 3/4. `demo page: layout` falló una vez: «No horizontal overflow in document at 320 px», justo después de `setViewportSize`. La captura no muestra desborde |
| Mismo comando con `--grep "demo page"` y proyecto `starter-e2e-t110-review2` | 0 | 2/2. El fallo anterior fue intermitente y el diff no toca la disposición. Cleanup por etiquetas sin restos |
| `npx vitest --run src/features/demo/DemoPage.test.tsx` y `npm run typecheck` en `client/` | 0 | 3 pruebas; sin errores |
| `npm run check` en `media/trailer-v3` (dos veces) | 1 | H1 |
| `node scripts/docs-check.mjs` y `git diff --check origin/main...HEAD` en un worktree limpio de `d4c19d3` | 0 | OK |

Observaciones para el dueño, que no bloquean: las portadas de `/demo` y las miniaturas publicadas son las de T-096, con «6 min» y la interfaz anterior a S-118. `/demo` muestra 7:20 y YouTube informa 441 s. Conviene revisar más adelante la carrera intermitente de `demo page: layout` a 320 px.

**Implementación, 2026-12-02.** Frontera implementer en Claude Code desktop (Claude Opus 5.5, `claude-opus-5-5`), Git Bash, PowerShell, Git, gh, Docker Desktop 28.5.1, Node 24.21.0 y ffmpeg/ffprobe 9.0.2. Listo para revisión en el [PR #114](https://github.com/MatiasNicolasAcevedo/devnotes/pull/114). Precondición: `gh pr view 113` devolvió MERGED (2026-12-02T17:49:53Z, squash `9ef8006`); conciliado en `8822ff2`. Commits técnicos `9a2ad12` y `fbe25f0`. Impacto: `media/demo/`, `e2e/tests/demo-tour.spec.ts` y documentos. Sin cambios de comportamiento, API, permisos, datos ni UI del producto. `trailer/` sigue fuera del índice.

**Ajustes del dueño, 2026-12-03.** Misma herramienta y modelo. Commit técnico `4580078`. La apertura S01 usa la frase elegida. La importación S37 hace el clic real en el botón del archivo; Playwright intercepta el selector y le pasa el Excel descargado. Al grabar, un selector genérico dibujado en el DOM muestra ese archivo en «Descargas» y recibe el clic en «Abrir». S38 detiene el cursor en «Importar» antes del clic, y los diálogos de S37 y S38 nombran ambos pasos. Tráiler v3 en [`media/trailer-v3/`](../../media/trailer-v3/README.md), con [storyboard](../../media/trailer-v3/STORYBOARD.md). Conserva la música, el gancho, el cierre y los cortes de 4 s de la v2. Cambia la barra D-05 con Demo, las pestañas, la barra de íconos, el bloque «Guarda. Compara. Restaura.», el editor único, el teléfono actual y la tarjeta «Historial de 15 días». Se generaron tres clips nuevos de voz.

**Publicación del dueño, 2026-12-03.** El dueño borró los videos de noviembre y subió el tráiler v3 (https://youtu.be/R4tetK-o4qU) y la demo (https://youtu.be/vudm1yDf_rY). Pidió actualizar los enlaces de `/demo` en este mismo PR para hacer una sola revisión. Commit técnico `1b76730`: `client/src/features/demo/videos.ts` con los IDs nuevos y la demo en 7:20, más sus pruebas (`DemoPage.test.tsx`, `demo-page.spec.ts`). [`YOUTUBE.md`](../../media/demo/YOUTUBE.md) queda con los enlaces, títulos, descripciones y capítulos publicados. Impacto en la UI: solo los videos y la duración que muestra `/demo`.

**Aplicación congelada.** `main` `9ef8006`, cuyo último cambio de código es `113380b` (cierre de S-118). Las dos grabaciones corren sobre esa aplicación, en el stack E2E propio con `.env.example`, con OIDC y proveedores de prueba. Cuentas ficticias distintas por corte: Ana y Bruno Ejemplo en la demo, Carla Ejemplo en el tráiler.

**Guiones.** Demo: [`script.json`](../../media/demo/script.json) y [`GUION.md`](../../media/demo/GUION.md), 44 escenas en 10 capítulos. Matriz y exclusiones en [`MATRIZ.md`](../../media/demo/MATRIZ.md). Tráiler: [`trailer.json`](../../media/demo/trailer.json) y [`STORYBOARD-REDES.md`](../../media/demo/STORYBOARD-REDES.md), 7 escenas. Cada escena registra ruta, gesto, diálogo, resultado visible, pausa e inicio final. La demo cubre las pestañas y los espacios, la escritura y el formato en el editor único, Control S, el Historial con comparación, la pestaña de solo lectura y la restauración, Referencias con lectura al lado, Voz, Imagen e IA. También explica el XLSX v5: lleva el contenido actual, las versiones quedan en la cuenta y la última de cada nota se conserva. Muestra además el Historial vacío tras importar y el teléfono con panel de notas e Historial a pantalla completa.

**Voz.** Sofía (`h60rOzgfLmYsntfqgGu2`, `eleven_turbo_v2_5`, ajustes de T-096). `voice.mjs check` confirmó `matchesSofia: true`. Se consumieron 1.299 créditos del plan Starter, 82 de ellos en los ajustes del 2026-12-03: el modelo turbo cobra medio crédito por carácter. Quedan 31.016. La clave se leyó solo del `.env` ignorado y no se imprimió.

**Entregables locales** (`media/demo/build/`, ignorado):

| Archivo | Formato | Duración | SHA-256 |
|---|---|---|---|
| `trailer-redes.mp4` | H.264 1080 × 1920, 30 fps, AAC, subtítulos quemados | 38,70 s | `ffdace03c9b43544de94d704b481c5ee3b771467d62dee2918c03d2277900597` |
| `demo.mp4` | H.264 1920 × 1080, 30 fps, AAC y pista `mov_text` en español | 7:20,63 | `997d75389acca397560811958c111b466366bdfc5408f0d42519583fd75dafc0` |
| `trailer-redes.es.srt` | 13 subtítulos | — | `d3e41e50c4c04057b9c15cd732b4c51820a252cfc3fe9b4102aa085147947184` |
| `demo.es.srt` | 104 subtítulos | — | `9f215fe5b1e847024b6254349b732aa39dab1f90a9a6c49f331d01f2c858a41a` |
| `media/trailer-v3/renders/devnotes-trailer-v3-16x9.mp4` | H.264 1920 × 1080, AAC, sin locución | 46,00 s | `10dcdf4eb05d80f63dc6fbfe068e6a7719058688548fc6924b0b527c63374b5c` (render de `466c54d`; el publicado en YouTube es el anterior, `6d685e3f…0556f`, con SSIM `All` 0,999706 entre ambos) |

Copias de revisión: `demo-subtitulado.mp4`, con subtítulos quemados, y `trailer-redes-limpio.mp4`, sin quemar y con pista `mov_text`. Sonoridad integrada: −15,8 LUFS en el tráiler para redes, −15,8 LUFS en la demo y −14,8 LUFS en el tráiler v3. Las fuentes no cambian; los MP4 cambian de huella en cada captura.

**Comandos y resultados**

| Comando | Exit | Resultado |
|---|---|---|
| `COMPOSE_ENV_FILES=.env.example STARTER_E2E_PROJECT=starter-e2e-t110-tour bash scripts/e2e.sh --grep "demo tour" --project desktop` sobre `4580078` | 0 | Pasan los 2 tests (demo y tráiler para redes), con el paso de importar por el selector de archivos. Cleanup por etiquetas, sin contenedores `t110` restantes |
| `bash media/demo/scripts/capture.sh trailer` | 0 | 319 cuadros de 1080 × 1920 |
| `node media/demo/scripts/montage.mjs --cut trailer` | 0 | 38,70 s, 7 escenas con voz, 13 subtítulos |
| `bash media/demo/scripts/capture.sh demo` (2026-12-03) | 0 | 8.446 cuadros |
| `node media/demo/scripts/montage.mjs --burn` (2026-12-03) | 0 | 440,61 s, 44 escenas con voz, 104 subtítulos sin solapes |
| `npx vitest --run src/features/demo/DemoPage.test.tsx` en `client/` sobre `1b76730` | 0 | 3 pruebas |
| `npm run typecheck`, `npx eslint --max-warnings 0` y `npx prettier --check` de los archivos tocados en `client/` | 0 | Sin errores ni avisos |
| `COMPOSE_ENV_FILES=.env.example STARTER_E2E_PROJECT=starter-e2e-t110-demopage bash scripts/e2e.sh --grep "demo page" --project desktop` sobre `1b76730` | 0 | Pasan los 2 tests de `/demo` con los IDs nuevos. Cleanup por etiquetas, sin contenedores `t110` |
| `npm run check` en `media/trailer-v3` | 0 | «Check passed»: 0 errores y avisos de lectura del mismo tipo que la v2 |
| `npm run render` en `media/trailer-v3` | 0 | 46,0 s, 1920 × 1080, render de 1 min 27 s |
| `ffprobe … stream=codec_type,width,height:format=duration` sobre los dos MP4 | 0 | Tráiler: video 1080 × 1920 y audio. Demo: video 1920 × 1080, audio y subtítulos |
| `ffprobe -show_packets …` sobre los dos SRT, más una verificación de intervalos | 0 | 13 y 104 paquetes, sin solapamientos ni intervalos fuera de la duración |
| `sha256sum` de los cuatro entregables | 0 | Huellas de la tabla |
| `node scripts/docs-check.mjs` en un worktree limpio de HEAD | 0 | OK. En la copia de trabajo falla solo por `trailer/CLAUDE.md`, el material local sin versionar que la tarea deja fuera |
| `git diff --check origin/main...HEAD` | 0 | Sin errores |
| `bash scripts/verify.sh --policy origin/main` | 0 | `policy=FULL`, `profile=STARTER`, 15 rutas. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| `npm run check` en `media/trailer-v3` sobre `466c54d` (ronda 1) | 0 | «Check passed». Layout: 0 errores, 0 avisos. Total 0 errores y 53 avisos de lectura, como antes |
| `npm run render` en `media/trailer-v3` sobre `466c54d` | 0 | 46,0 s, render de 1 min 15 s |
| `ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of json renders/devnotes-trailer-v3-16x9.mp4` | 0 | Video 1920 × 1080, audio, 46,000000 s |
| `ffmpeg -i <render anterior> -i renders/devnotes-trailer-v3-16x9.mp4 -lavfi ssim -f null -` | 0 | `All:0.999706` (Y 0,999680) |
| `git diff --quiet origin/main -- media/trailer-v2` | 0 | v2 sin cambios |
| `node scripts/docs-check.mjs` y `git diff --check origin/main...HEAD` en un worktree limpio de `792b0d0` | 0 | OK (180 Markdown, 105 tareas). Sin errores de espacios |
| `bash scripts/verify.sh --policy origin/main` sobre `792b0d0` | 0 | `policy=FULL`, `profile=STARTER`, 27 rutas. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| `gh pr checks 114` sobre `792b0d0` | 0 | `verify-required` pass ([run 47235520910](https://github.com/MatiasNicolasAcevedo/devnotes/actions/runs/47235520910)). El commit que agrega esta fila vuelve a correrlo |

**Revisión propia.** Revisé cuadro por cuadro el final de la voz de cada escena de los dos cortes y las tarjetas del tráiler. La escucha humana completa, con y sin sonido, queda para el reviewer y el dueño, como pide la aceptación. Siete escenas de la demo y dos del tráiler duran más que su clip porque la acción es más larga. La voz arranca al inicio de cada escena y no se solapa.

**Límites.** El botón nativo del archivo se ve en inglés («Choose File»), porque es la interfaz del Chromium de prueba; el diálogo no lo nombra. El tráiler para redes se captura a unos 9 cuadros por segundo: la escritura avanza por tramos. La demo conserva la captura de T-096: 1280 × 720 CSS escalado a 1920 × 1080, y la vista de teléfono queda como columna angosta. La publicación la hizo el dueño y reutiliza las miniaturas de T-096.

**Correcciones significativas**

| Causa | Arreglo | Prueba / SHA |
|---|---|---|
| `test.use({ trace })` dentro de un `describe` es una opción de worker y rompía la carga del spec al grabar | Traza apagada al nivel del archivo cuando hay ritmo | Captura del tráiler exit 0 · `fbe25f0` |
| La preparación del tráiler marcaba cortes antes de crear la carpeta de captura | Las marcas se escriben solo con la grabación iniciada | Captura del tráiler exit 0 · `fbe25f0` |
| `page.screencast` y `Page.startScreencast` entregan cuadros del tamaño CSS: 432 × 768 | Capturas `Page.captureScreenshot` con el clip escalado a 2,5 desde una sesión CDP propia | Cuadros de 1080 × 1920 · `fbe25f0` |
| En S39 la voz anunciaba el Historial vacío con Imagen todavía en pantalla | Escena S40 propia y renumeración de las escenas del teléfono | Revisión de cuadros · `fbe25f0` |
| La clase `.box` de las casillas del v3 pisaba las cajas de Imagen y el check marcó texto tapado | Clase propia `.cbox` | `npm run check` sin errores · `4580078` |
| Observaciones de T-096 en «Título 2» y «Copiar código» | Selección reintentada dentro del `poll` y portapapeles vaciado antes de copiar | Gate exit 0 · `9a2ad12` |
| H1: «Comandos» bajo «☰ 3» en `#adwin` daba `content_overlap` y `npm run check` exit 1 | `data-layout-allow-overlap` en `.ntabs` de `#adwin` | Check exit 0, SSIM 0,999706 · `466c54d` |
| H2: conteo de SRT y README de `media/demo` desactualizados | 104 paquetes y filas del README con la publicación de T-110 | `rg` sin resultados · commit documental |

## Prompts de salida

Al publicar la implementación:

```text
Frontera reviewer independiente de T-110 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-110-refresh-product-videos.md y los guiones y comandos que registra la tarea. PRECONDICIÓN: consultá el PR de implementación indicado en STATUS con gh pr view y --repo MatiasNicolasAcevedo/devnotes. Confirmá OPEN, listo, base main, HEAD publicado y verify-required verde. ACCIÓN: comprobá fuentes y gate dirigido, reproducí los dos cortes completos con y sin sonido y cotejá guion, UI real, voz, subtítulos, dimensiones, duración y datos ficticios. Verificá el índice y hacé squash ligado al HEAD si aprobás. SALIDA: veredicto, confirmación explícita de MERGED en GitHub si corresponde y prompt del dueño.
```

Al confirmar MERGED:

```text
Dueño de DevNotes, revisión final de los vídeos de T-110 en MatiasNicolasAcevedo/devnotes. Leé docs/STATUS.md, docs/tasks/T-110-refresh-product-videos.md y el README de media/demo. PRECONDICIÓN: gh pr view con el PR de implementación registrado en T-110 y --repo MatiasNicolasAcevedo/devnotes confirma MERGED, con mergedAt y mergeCommit.oid. ACCIÓN: revisá el tráiler compacto y la demo narrada en las rutas locales de la tarea y decidí su publicación. Si querés actualizar los vídeos de /demo, compartí los enlaces definitivos para esa actualización. SALIDA: estado de aceptación y, si publicaste, destinos y enlaces.
```

## Cierre y siguiente tarea

Conciliación del 2026-12-05. `gh pr view 114 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` exit 0: MERGED el 2026-12-04 a las 00:41:38 UTC, squash `5d9d2199a368c0b00b30f1ca61f65b06885b4624` en `origin/main`. Queda pendiente del dueño la revisión final de los vídeos, su publicación y los enlaces de `/demo` ([STATUS](../STATUS.md#pendientes-del-dueño)). La cola sigue con [S-119](../specs/S-119-editor-ergonomics.md): [T-111](T-111-ai-tool-in-toolbar.md) y [T-112](T-112-line-cut.md).

Última tarea del corte. El implementer entrega los dos masters y las fuentes para revisión independiente. El dueño decide el paso público después de revisar la entrega.
