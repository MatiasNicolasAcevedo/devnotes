---
id: T-115
status: in_review
priority: P1
size: S
milestone: M11
spec: S-119
depends_on: [T-114]
branch: claude/project-thread-pyblh8
role: implementer
executor: frontier
pr: null
---
# T-115 · Tab con dos espacios e imágenes de hasta 10 MB

## Objetivo

Pedido del dueño del 2026-12-22. Al escribir una nota, Tab agrega dos espacios, como dos pulsaciones de la barra espaciadora. En Imagen a texto, el límite sube de 1 MB a 10 MB, porque muchas capturas de pantalla superan 1 MB.

## Alcance

- **Tab.** [Regla en S-119](../specs/S-119-editor-ergonomics.md#ajuste-del-dueño-del-2026-12-22--tab). Solo en el contenido editable de la nota.
- **Imagen.** [Regla en S-112](../specs/S-112-screenshot-ocr.md#ajuste-del-dueño-del-2026-12-22). OCR.space Free admite 1 MB por archivo, por eso el navegador comprime antes de enviar. Subir ese límite en el proveedor exigiría un plan pago.

Solo cambia `client/`. Sin cambios de API, servidor, proxy, datos, permisos ni dependencias.

## Aceptación y pruebas

| ID | Criterio | Prueba |
|---|---|---|
| AC-01 | Cada Tab agrega dos espacios en párrafo, lista y código. Enter y Tab bajan de línea y agregan el espacio. Persiste al recargar | `NoteEditor.test.tsx` y E2E «tab spaces» |
| AC-02 | Mayús+Tab, y Escape seguido de Tab, salen del editor. Solo lectura no retiene Tab. Con sugerencias de referencias, Tab lleva a la lista | `NoteEditor.test.tsx` y E2E «tab spaces» y «free-notes: lists» |
| AC-03 | Se acepta una imagen de hasta 10.000.000 bytes y se rechaza una mayor | `api.test.ts`, `OcrDialog.test.tsx` y E2E «screenshot OCR» |
| AC-04 | Una imagen de más de 1 MB se comprime y se extrae por el recorrido real. Una de hasta 1 MB viaja intacta | `fitScreenshot.test.ts` y E2E «screenshot OCR: compress» |
| AC-05 | Si no se puede preparar, o si se cancela, no se envía nada | `fitScreenshot.test.ts` |

- En client, `npx vitest run src/features/ocr src/features/notes` y `npx tsc -b`.
- `bash scripts/e2e.sh --grep "tab spaces|line cut|free-notes: lists" --project desktop` y `bash scripts/e2e.sh --grep "screenshot OCR|image-text-library" --project desktop`, cada uno con su `STARTER_E2E_PROJECT`.
- `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main`. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Checkpoint vigente

Frontera, Claude Code con Opus 5.6, base `00aaa7c`. El dueño pidió en la sesión llevar todo el proceso, con revisión, PR y merge, en una sola sesión ([decisión](../AUTONOMY.md#modo-y-decisiones-vigentes)). La revisión no es independiente de la autoría.

| Comprobación | Resultado |
|---|---|
| Unitarias y de componente | 246/246 en `ocr` y `notes`, con un error no capturado de la prueba nueva, ya corregido. Después, 225/225 en `ocr` y `notes/editor`, exit 0 |
| `npx tsc -b`, ESLint con cero warnings y Prettier | Exit 0 |
| E2E de Tab, corte de línea y listas, desktop | 4/4, exit 0 |
| E2E de Imagen, desktop | 5/5, exit 0. Incluye un PNG real de más de 4 MB comprimido por Chromium y aceptado por el servidor |

Los E2E corrieron en un contenedor en la nube, sobre una copia de estas fuentes cuyos Dockerfiles solo agregaban el certificado del proxy de red. La imagen `mock-oauth2-server` 3.0.3 no se podía descargar de ghcr.io, así que se armó con el mismo artefacto publicado en Maven Central.

Sin probar: precisión de OCR.space real con una captura comprimida.

## Correcciones significativas

| Causa | Arreglo | Prueba |
|---|---|---|
| Tab retenido dejaba las casillas y el resto de la página sin acceso hacia adelante por teclado | Escape libera el Tab siguiente | AC-02 |
| La prueba nueva usaba `mousedown` en ProseMirror y jsdom no tiene `elementFromPoint` | Perder y recuperar el foco | Exit 0 |

## Cierre y siguiente tarea

Sin tarea siguiente: [STATUS](../STATUS.md) espera el próximo pedido del dueño.
