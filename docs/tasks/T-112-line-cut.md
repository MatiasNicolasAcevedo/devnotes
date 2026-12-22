---
id: T-112
status: done
priority: P2
size: S
milestone: M11
spec: S-119
depends_on: [T-111]
branch: codex/t-112-line-cut
role: implementer
executor: frontier
pr: 117
---
# T-112 · Ctrl+X sin selección corta la línea

## Objetivo

Con el cursor en una fila y sin selección, Ctrl+X (o Cmd+X en macOS) quita esa fila y la deja en el portapapeles, como en los editores de código. La numeración del margen sigue consecutiva. Con selección, cortar funciona como hoy. Cubre las reglas L1 a L6 de [S-119](../specs/S-119-editor-ergonomics.md#corte-de-línea-t-112).

Habilitada al comprobar el [MERGED de T-111](T-111-ai-tool-in-toolbar.md#cierre-y-siguiente-tarea). Es la última tarea de S-119. Tras su merge, la iteración vuelve al dueño para la aceptación.

## Alcance y decisiones resueltas

- **Incluye.** Una función pura, `lineCut(state)`, que devuelve `{ text, tr }` o `null`. Una extensión Tiptap con un plugin de ProseMirror cuyo `handleDOMEvents.cut` aplica el resultado, registrada en `noteExtensions`. Pruebas unitarias y un E2E desktop.
- **Línea**, según L2:
  - párrafo o título de primer nivel: el bloque entero, incluidos los párrafos antiguos con `\n` internos;
  - elemento de lista o casilla: ese elemento; si es el único, la lista entera;
  - bloque de código: la línea de texto del cursor con un salto adyacente; si es la única, el bloque entero;
  - si el documento quedara vacío, un párrafo vacío.
- **Portapapeles.** Solo `text/plain`: el texto de la fila según `clipboardTextSerializer`, más `\n`. En un bloque de código, la línea de código más `\n`. Si `event.clipboardData` no existe, no se borra nada y se devuelve `false`.
- **Transacción.** Un solo despacho de una transacción de corte con `setMeta('uiEvent', 'cut')` y `scrollIntoView()`. `closeHistory` separa el corte de la edición anterior y una transacción anexada de solo metadatos lo separa de la siguiente. El cursor queda al comienzo de la fila que ocupó el lugar, o de la nueva última fila si se cortó la última (L4).
- **Condiciones.** Solo actúa con selección vacía (`TextSelection` colapsada) y `view.editable`. Con selección no vacía devuelve `false` y deja actuar a ProseMirror. Los editores de solo lectura no cambian.
- **Alternativa preautorizada (L6).** Si el rojo demuestra que Chromium no emite `cut` con la selección colapsada, interceptar `Mod-x` en `handleKeyDown`, seleccionar el rango de la fila y dejar que el navegador emita `cut`. Después el mismo plugin aplica el resultado de `lineCut`. Registrar la evidencia en «Correcciones significativas».
- **Excluye.** El pegado «de fila completa» al estilo VS Code, otros atajos de línea, `navigator.clipboard`, `text/html`, el backend y el aviso visual del atajo.

## Leer antes

- [S-119](../specs/S-119-editor-ergonomics.md): reglas L1 a L6, AC-06 y AC-07.
- [client/AGENTS.md](../../client/AGENTS.md).
- [NoteEditor.tsx](../../client/src/features/notes/editor/NoteEditor.tsx): `clipboardTextSerializer`, `handlePaste` y `handleKeyDown`.
- [noteExtensions.ts](../../client/src/features/notes/editor/noteExtensions.ts) y [freeNoteFormatting.test.ts](../../client/src/features/notes/editor/freeNoteFormatting.test.ts), para armar un `Editor` en pruebas.
- [editor-ergonomics.spec.ts](../../e2e/tests/editor-ergonomics.spec.ts), test «multiline clipboard…», para el uso real del portapapeles.

## Archivos y pasos

Archivos previstos:
- `client/src/features/notes/editor/lineCut.ts` (nuevo)
- `client/src/features/notes/editor/noteExtensions.ts`
- `client/src/features/notes/editor/lineCut.test.ts` (nuevo)
- `e2e/tests/editor-ergonomics.spec.ts`

1. **Rojo E2E.** Agregar «line cut: Ctrl+X without a selection cuts the current line», solo desktop (`test.skip(isMobile, …)`). Pasos:
   - `login`, `createTab`, permisos `clipboard-read` y `clipboard-write`; escribir A, B y C en tres filas y dejar el cursor en B con `ArrowUp`;
   - `Control+X` deja `['A', 'C']` en `:scope > p`, y el portapapeles queda en `B\n` (normalizar `\r\n`);
   - `Control+Z` deja `['A', 'B', 'C']`; un nuevo `Control+X` deja `['A', 'C']`;
   - `Control+Home` y `Control+V` dejan `['B', 'A', 'C']`;
   - esperar `savedIndicator`, recargar y comprobar `['B', 'A', 'C']`.

   La numeración del margen sale de un contador CSS: se comprueba por la cantidad de filas. Registrar el rojo antes del arreglo.
2. **Función pura y unitarios.** Escribir `lineCut(state)` y `lineCut.test.ts`, con los casos de AC-07:
   - título, elemento de lista intermedio y único, y casilla;
   - línea de código intermedia y única, y única fila del documento;
   - selección no vacía, que devuelve `null`;
   - posición final del cursor, y deshacer en un paso con `undo` de `@tiptap/pm/history`.
3. **Extensión.** Crear la extensión con `handleDOMEvents.cut` y registrarla en `noteExtensions`. Correr el gate diario.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-07: definición de línea, texto, cursor y deshacer | Unitario: regla pura sin DOM | `npx vitest run src/features/notes/editor/lineCut.test.ts src/features/notes/editor/NoteEditor.test.tsx` en client/ | Verde. NoteEditor queda como regresión del portapapeles y el pegado |
| Tipos, lint y formato del cliente | Estático | `npx tsc -b && npm run lint && npm run format:check` en client/ | Exit 0 y cero warnings |
| AC-06 con teclado y portapapeles reales, más regresión de copia y pegado | E2E: el evento `cut` y el portapapeles solo existen en el navegador | `STARTER_E2E_PROJECT=starter-e2e-t112 bash scripts/e2e.sh --grep "line cut:\|multiline clipboard\|notes editor:" --project desktop` en la raíz, Git Bash | Rojo del paso 1 antes del arreglo; después exit 0 y cleanup por label |
| Documentos y diff | Siempre | `node scripts/docs-check.mjs` y `git diff --check origin/main...HEAD` en la raíz | Exit 0 |
| Perfil del diff | Informativo | `bash scripts/verify.sh --policy origin/main` | Anotar el perfil. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| CI | Merge | `verify-required` del HEAD publicado | Verde |

## Checkpoint vigente

**2026-12-07 · Revisión independiente del cierre excepcional de H3.** Frontera reviewer en Codex Desktop (GPT-6, variante y esfuerzo no expuestos), con PowerShell, Git, GitHub CLI, Git Bash, Node 24.21.0, Docker Desktop, Vitest y Playwright/Chromium. La corrección `979b9366d99349579af679306fe7d1c679086075` respeta el cursor visible al pegar con selección colapsada en el editor enfocado. Impacto en la UI de edición de notas.

El [PR #117](https://github.com/MatiasNicolasAcevedo/devnotes/pull/117) estaba `OPEN` y listo en `1d753436153bb4844971624ecc7604af0cd459c1`, sobre `main` `5b973ae01d73f4a5466d9ab30de7b8aaa1af6455`. Coincidió con `origin/codex/t-112-line-cut`. Su padre directo es la corrección técnica y el commit superior modifica solo documentación. Se revisó el diff publicado en un worktree aislado.

| Verificación | Comando y exit | Resultado |
|---|---|---|
| HEAD, base y CI de entrada | `git fetch origin main codex/t-112-line-cut`, `gh pr view 117 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,baseRefOid,headRefOid,statusCheckRollup`, `git rev-parse origin/main origin/codex/t-112-line-cut origin/codex/t-112-line-cut^` y `git show --name-status origin/codex/t-112-line-cut` (0 en cada uno) | [verify-required SUCCESS](https://github.com/MatiasNicolasAcevedo/devnotes/actions/runs/47922320282/job/146988366249) para el HEAD de entrada |
| Gate diario registrado | [Checkpoint de la corrección](https://github.com/MatiasNicolasAcevedo/devnotes/blob/1d753436153bb4844971624ecc7604af0cd459c1/docs/tasks/T-112-line-cut.md#checkpoint-vigente) y [evidencia de la ronda 2](https://github.com/MatiasNicolasAcevedo/devnotes/blob/df53f69e96287785bba4da22748d15859ecd1023/docs/tasks/T-112-line-cut.md#checkpoint-vigente) | El gate del autor registra 43 pruebas dirigidas, tipos, lint, formato y 5 E2E desktop verdes en las mismas fuentes. La segunda ronda acredita H1, H2 y corte y pegado de viñeta, casilla, bloque de código y fila única |
| Regresión de H3 | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx -t 'pega en el cursor visible'` en `client/` (0) | Una prueba verde. Con el cursor DOM en A:0 y la selección del editor aún en C, pegó `B` antes de `A` |
| AC-06 en Chromium | `STARTER_E2E_PROJECT=starter-e2e-t112-h3-review bash scripts/e2e.sh --grep 'line cut: Ctrl[+]X without a selection' --project desktop` (0) | Una prueba verde con teclado y portapapeles reales. Ctrl+Home dejó el cursor al inicio de A. La secuencia `B, A, C` se verificó antes y después de recargar. Cero contenedores, redes y volúmenes del proyecto tras el cleanup |
| Documentos, diff y perfil | `node scripts/docs-check.mjs`, `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` (0 / 0 / 0) | 183 Markdown, 107 tareas y HANDOFF 22/22. Perfil `APPLICATION`, política `FULL` informativa |
| Conversaciones | Consulta de hilos y comentarios de la PR 117 en GitHub | Cero hilos en línea. H1, H2 y H3 de las dos rondas quedan cubiertos por la evidencia registrada |

H3 satisface L3 y la condición de cierre de AC-06. Esta transición documental deja la tarea `mergeable`. Antes de publicar `APROBADO`, falta verificar `docs-check`, `git diff --check`, `verify-required` y conversaciones sobre el HEAD de esta transición. El squash queda ligado a ese SHA y se confirma con `gh pr view 117 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit`. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Hallazgo de la ronda 2

- **H3 · P2 · L3 / AC-06.** En Chromium, con `A, B, C`, el primer Ctrl+X quitó B y copió `B\n`. Ctrl+Z restauró el documento y el cursor en B. El segundo Ctrl+X volvió a dejar `A, C`. Después de Ctrl+Home y Ctrl+V, ambas corridas obtuvieron `A, B, C` en lugar de `B, A, C` en [la aserción previa al guardado](https://github.com/MatiasNicolasAcevedo/devnotes/blob/df53f69e96287785bba4da22748d15859ecd1023/e2e/tests/editor-ergonomics.spec.ts#L137). El E2E de la segunda ronda pulsaba Ctrl+V inmediatamente después de Ctrl+Home, sin registrar la posición en ese punto. **Cierre:** comprobar la posición al inicio de A antes de pegar, corregir el producto si el pegado usa otra posición y dejar verde el recorrido completo, con `B, A, C` antes y después de recargar. Conservar teclado y portapapeles reales, assertions, retries y deadlines.

## Hallazgos de la ronda 1

- **H1 · P2 · L5 / AC-07.** En un bloque con `uno\ndos\ntres`, cortar `dos` y escribir `X` de inmediato deja `uno\nXtres`. En Chromium y en la prueba unitaria, el primer Ctrl+Z quita `X` y restaura `dos` en el mismo paso. El `closeHistory` de [lineCut.ts](../../client/src/features/notes/editor/lineCut.ts) separa el corte de la edición anterior y deja abierta su agrupación con la edición siguiente en la misma posición. **Cierre:** el primer Ctrl+Z deja `uno\ntres`, el segundo restaura `uno\ndos\ntres` y el cursor original. Conservar también el deshacer separado de dos cortes consecutivos.
- **H2 · P2 · L2 y L4 / AC-07.** El editor admite un bloque con `uno\rdos\n\ntres`. Al cortar `dos`, borrar el salto siguiente une el CR anterior al LF de la fila vacía y forma un CRLF. El resultado actual tiene solo `uno` y `tres`. **Cierre:** el portapapeles contiene `dos\n`, el documento conserva `uno`, la fila vacía y `tres`, y el cursor queda al comienzo de la vacía. Conservar los casos de LF, CRLF y CR de [lineCut.test.ts](../../client/src/features/notes/editor/lineCut.test.ts).

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-12-07 · `dbb572e` | El E2E rojo observó el evento real y la fila intacta | Manejar `cut` y registrar la extensión. Chromium permitió usar el evento sin seleccionar el texto desde `keydown` | Rojo en `58691d2`, verde de escritorio tras el arreglo |
| 2026-12-07 · `c624d49` | El fixture llamó a `Schema.node` con `null` como contenido vacío. TypeScript dio exit 2 y el build del E2E se detuvo con exit 1 | Usar `undefined` para el contenido opcional | Tipos y E2E dirigido con exit 0 |
| 2026-12-07 · `0a8617b` | El pegado en código puede conservar saltos CRLF. El primer cálculo cortaba solo el LF al borrar la última línea | Contar CRLF como un salto y quitarlo completo | Unitarios con LF, CRLF y CR, exit 0 |
| 2026-12-07 · `0de4be8` (H1) | La escritura adyacente se agrupaba con el corte | Cerrar el grupo justo después del corte con una transacción de solo metadatos anexada al mismo despacho | Vitest y Chromium, rojo en `8077b63`, verde con los dos Ctrl+Z y el cursor original |
| 2026-12-07 · `0de4be8` (H2) | Al quitar la fila, un CR y un LF que eran saltos separados se juntaban en un CRLF | Completar el CR previo para conservar dos saltos separados y situar el cursor después del primero | Vitest, rojo en `8077b63`, verde con `dos\n` en el portapapeles y `uno\r\n\ntres` en el bloque |
| 2026-12-07 · `979b936` (H3) | El pegado usaba la posición del editor aunque el navegador ya hubiera movido el cursor. Con A:0 en el navegador y C:0 en el estado, se insertaba antes de C | Leer la posición visible de un cursor colapsado en el editor enfocado y usarla en la transacción de pegado. Acreditar la llegada del cursor a A en AC-06 | Componente rojo con `A, B, C` y verde con `B, A, C` |

## Prompts de salida

Para el cierre excepcional de H3, usar el [prompt vigente en STATUS](../STATUS.md#prompt-de-la-siguiente-sesión).

Al publicar la implementación o una corrección (para el reviewer):

```text
Actuá como frontera reviewer de T-112 en MatiasNicolasAcevedo/devnotes. Sesión nueva, distinta de la autora.

LEER: AGENTS.md, docs/STATUS.md, docs/agents/reviewer.md, docs/tasks/T-112-line-cut.md, docs/specs/S-119-editor-ergonomics.md y client/AGENTS.md.
PRECONDICIÓN: gh pr view <número del PR registrado en T-112> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,headRefOid,statusCheckRollup muestra OPEN, listo, base main, el HEAD registrado en el checkpoint y verify-required en SUCCESS. Si no se cumple, informar el estado real y entregar el prompt corregido.
ACCIÓN: 1) Revisar el diff contra L1-L6, AC-06 y AC-07: definición de línea por tipo de bloque, que nunca borre sin copiar, cada corte como paso de deshacer y nada nuevo en solo lectura. 2) Repetir lineCut.test.ts y el E2E «line cut:». 3) Probar a mano en el navegador: lista, casilla, bloque de código y única fila, con pegado posterior. 4) Si aprueba: transición documental a mergeable con el prompt del dueño en STATUS, esperar CI del nuevo HEAD, squash ligado a ese HEAD y confirmar MERGED con state, mergedAt y mergeCommit.oid. Si no: hallazgos con su condición de cierre.
GATE: diario (dirigidos, E2E filtrado, docs-check). FULL y STARTER están diferidos: no ejecutarlos sin orden expresa del dueño.
SALIDA: veredicto APROBADO con MERGED confirmado, o hallazgos. Terminar con el prompt de la sesión siguiente en STATUS y completo en la respuesta final.
```

Al aprobar y mergear (aceptación del dueño, fin de S-119):

```text
Dueño de DevNotes, aceptación de S-119 (T-111 y T-112) en MatiasNicolasAcevedo/devnotes. Sesión nueva.

LEER: docs/STATUS.md, docs/specs/S-119-editor-ergonomics.md y docs/tasks/T-112-line-cut.md.
PRECONDICIÓN: gh pr view <número del PR de T-112> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit muestra MERGED, con mergedAt y mergeCommit.oid válidos, y Render desplegó ese commit de main.
ACCIÓN: 1) En escritorio y en el teléfono, seleccionar texto en una nota: nada se mueve y «✦ Consultar con IA» se habilita en la barra. 2) Con el cursor en una fila sin selección, Ctrl+X la quita, Ctrl+V la reinserta y Ctrl+Z deshace. 3) Confirmar la aceptación o describir el ajuste. La próxima rama habilitada concilia T-112 como done.
SALIDA: aceptación de S-119 o lista de ajustes para frontera planner.
```

## Cierre y siguiente tarea

[PR #117](https://github.com/MatiasNicolasAcevedo/devnotes/pull/117) MERGED el 2026-12-07T23:05:36Z, squash `6efa8ea8c04c6722906bf3a353b120fa08fbc9b6`, confirmado con gh pr view en T-113. Aceptación de S-119 pendiente del dueño.
