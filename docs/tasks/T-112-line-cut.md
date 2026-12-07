---
id: T-112
status: in_review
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
- **Transacción.** Una sola, con `setMeta('uiEvent', 'cut')`, `scrollIntoView()` y `closeHistory`, para que cada corte sea su propio paso de deshacer. El cursor queda al comienzo de la fila que ocupó el lugar, o de la nueva última fila si se cortó la última (L4).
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

**2026-12-07 · Entrega para revisión.** Frontera implementer en Codex desktop (GPT-6, variante y esfuerzo no expuestos), con PowerShell, Git, GitHub CLI, Git Bash, Node 24.21.0 y Docker Desktop Linux.

`gh pr view 116 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` (exit 0) confirmó el [merge de T-111](T-111-ai-tool-in-toolbar.md#cierre-y-siguiente-tarea). `git fetch origin main` y `git switch --no-track -c codex/t-112-line-cut origin/main` (exit 0) dejaron la rama sobre `5b973ae01d73f4a5466d9ab30de7b8aaa1af6455`. La conciliación y el inicio quedaron en `3cf2f83`.

El corte de línea, la posición del cursor y el deshacer funcionan en Notas con el autoguardado existente. `lineCut` calcula el corte y el plugin de `noteExtensions` escribe el portapapeles antes de despachar la transacción. `NoteEditor` y `lineCut` comparten el serializador de texto. Impacto en el comportamiento del editor y la persistencia de ese gesto, sin cambios de API, permisos ni formato de datos.

Fuentes probadas en `0a8617bb0fd60f9b0284b9e88ab5f3f5d585725f`, sobre la base indicada. El commit documental de entrega lo tiene como padre directo. [PR #117](https://github.com/MatiasNicolasAcevedo/devnotes/pull/117) · [Checks del HEAD](https://github.com/MatiasNicolasAcevedo/devnotes/pull/117/checks).

| Verificación | Comando | Exit | Resultado |
|---|---|---|---|
| Rojo anterior al arreglo | `STARTER_E2E_PROJECT=starter-e2e-t112 bash scripts/e2e.sh --grep "line cut:" --project desktop` | 1 | Árbol reproducible en `58691d2`. Chromium emitió un `cut` real con el cursor en B. Falló la comparación de filas porque B seguía presente |
| Unitarios y componente | `npx vitest run src/features/notes/editor/lineCut.test.ts src/features/notes/editor/NoteEditor.test.tsx` en `client/` | 0 | 40 pruebas en dos archivos, incluidos selección, solo lectura y portapapeles ausente o con escritura fallida |
| Tipos, lint y formato | `npx tsc -b && npm run lint && npm run format:check` en `client/` | 0 | Verdes, con cero warnings de lint |
| E2E diario | `STARTER_E2E_PROJECT=starter-e2e-t112 bash scripts/e2e.sh --grep "line cut:\|multiline clipboard\|notes editor:" --project desktop` | 0 | Cuatro casos en el SHA técnico de entrega. Corte, portapapeles, cursor, deshacer, pegado y recarga. Cleanup verificado: cero contenedores, volúmenes y redes bajo la etiqueta exacta |
| Documentos | `node scripts/docs-check.mjs` | 0 en el árbol versionado | `git archive` del commit en un directorio limpio. La ejecución directa en el checkout local da exit 1 por `trailer/CLAUDE.md`, un archivo preexistente sin versionar |
| Diff y perfil | `git diff --check origin/main...HEAD` y `bash scripts/verify.sh --policy origin/main` | 0 / 0 | Perfil `APPLICATION`, política `FULL` informativa. FULL/STARTER: DIFERIDO POR EL DUEÑO |
| Publicación | `git push -u origin codex/t-112-line-cut`, `gh pr create --repo MatiasNicolasAcevedo/devnotes --base main --head codex/t-112-line-cut --draft` y `gh pr view 117 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,baseRefName,headRefOid` | 0 / 0 / 0 | Borrador inicial abierto en `58691d2` contra `main`. `verify-required` del HEAD de entrega figura en los checks del PR |

Pendiente la revisión independiente, con el HEAD y el estado de CI que devuelve `gh pr view 117`.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-12-07 · `dbb572e` | El E2E rojo observó el evento real y la fila intacta | Manejar `cut` y registrar la extensión. Chromium permitió usar el evento sin seleccionar el texto desde `keydown` | Rojo en `58691d2`, verde de escritorio tras el arreglo |
| 2026-12-07 · `c624d49` | El fixture llamó a `Schema.node` con `null` como contenido vacío. TypeScript dio exit 2 y el build del E2E se detuvo con exit 1 | Usar `undefined` para el contenido opcional | Tipos y E2E dirigido con exit 0 |
| 2026-12-07 · `0a8617b` | El pegado en código puede conservar saltos CRLF. El primer cálculo cortaba solo el LF al borrar la última línea | Contar CRLF como un salto y quitarlo completo | Unitarios con LF, CRLF y CR, exit 0 |

## Prompts de salida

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

No pasa a done hasta comprobar el MERGED. Al ser la última tarea de S-119, el cierre entrega el prompt de aceptación del dueño. La siguiente rama habilitada concilia esta tarea.
