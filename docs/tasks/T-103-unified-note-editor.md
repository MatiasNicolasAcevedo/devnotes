---
id: T-103
status: done
priority: P1
size: M
milestone: M10
spec: S-118
depends_on: [T-102]
branch: codex/t-103-unified-note-editor
role: reviewer
executor: frontier
pr: 106
---
# T-103 · Editor único con barra de íconos, primero en Libres

## Objetivo

Tercera tarea de [S-118](../specs/S-118-notes-tabs.md). Las notas de Libres pasan a escribirse con el editor único: numeración a la izquierda, separadores, enlaces y referencias de Diario, y títulos, negrita, listas y código de Libres, todo desde una barra de íconos compacta. Diario no cambia todavía: T-104 hace el corte. `draft` solo porque espera el MERGED de [T-102](T-102-note-versions-api.md). Siguiente: [T-104](T-104-notes-tabs-cutover.md).

## Alcance y decisiones resueltas

- Contrato visual y de interacción en [S-118 · Editor único](../specs/S-118-notes-tabs.md#editor-único-t-103) y en la [maqueta 01](../../media/design/notes-tabs/01-a-escritorio-notas.png) (barra debajo de las pestañas).
- Carpeta nueva `client/src/features/notes/editor/`:
  - `NoteEditor.tsx` parte de `DailyEditor` (viewport, numeración, pegado con límites, enlace con `LinkDialog` y `normalizeLinkHref`, referencias, `readOnly`, `saveAiSource`, `extraTools` y `fillHeight`) y suma las extensiones de Libres (`freeNoteFormatting`, `freeNoteLists`, `freeNoteCodeBlock`).
  - `NoteToolbar.tsx` tiene los botones en el orden de S-118.
  - `noteExtensions.ts` reúne las extensiones.
  - `noteEditor.css` extiende el contador de `dailyEditor.css` a títulos, ítems de lista (también anidados) y bloques de código.
- Los íconos son SVG de trazo en `client/src/shared/ui/icons.tsx`, con los mismos dibujos de la maqueta. Sin dependencias nuevas.
- `FreeNotesPage` usa `NoteEditor` en lugar del editor de `FreeNoteEditor`. Conserva el título y el guardado manual de Libres hasta T-104. Los menús «Formato», «Lista» y «Herramientas» de Libres se reemplazan por la barra.
- `DailyNotesPage` no cambia. La extracción no altera el comportamiento de Diario: sus pruebas siguen verdes.
- «Guardar versión» todavía no aparece en Libres (llega en T-104). El lugar de la derecha muestra el estado y Copiar nota.
- Fuera: pestañas, rutas, autosave de Libres y teléfono más allá de que la barra pase a una segunda línea.

## Leer antes

1. [S-118](../specs/S-118-notes-tabs.md), «Editor único», y la [referencia visual](../../media/design/notes-tabs/README.md).
2. `client/src/features/daily/editor/DailyEditor.tsx` y `dailyEditor.css`.
3. `client/src/features/free-notes/FreeNoteEditor.tsx`, `freeNoteFormatting.ts`, `freeNoteLists.ts` y `freeNoteCodeBlock.ts`.
4. `client/AGENTS.md`.
5. `e2e/tests/free-notes.spec.ts` y `e2e/tests/daily-notes.spec.ts` (CA-01 a CA-03), para mantener sus regresiones.

## Archivos y pasos

Archivos previstos: `features/notes/editor/NoteEditor.tsx`, `NoteToolbar.tsx`, `noteExtensions.ts`, `noteEditor.css` y `NoteEditor.test.tsx`; `features/free-notes/FreeNotesPage.tsx` y `FreeNoteEditor.tsx`; `shared/ui/icons.tsx`; y `e2e/tests/notes-editor.spec.ts` (nuevo).

1. Prueba de componente roja: numeración por bloque e ítem, `aria-pressed` y atajos (Ctrl+Alt+0–3, Ctrl+B, Ctrl+K), selector de lenguaje dentro del código, separador e inserción de referencia.
2. Construir `NoteEditor` y `NoteToolbar` reutilizando las extensiones existentes sin copiarlas.
3. Conectar en `FreeNotesPage` y adaptar las pruebas de Libres a la barra nueva (mismas aserciones de contenido, selectores nuevos).
4. E2E nuevo, gate diario y PR. Capturas de escritorio de 1280 px y de 375 px en el checkpoint, comparadas con la maqueta 01.

## Aceptación y pruebas

| Criterio observable | Capa elegida y por qué | Comando exacto (directorio/entorno) | Resultado esperado |
|---|---|---|---|
| AC-07 barra, atajos y numeración | Componente con providers reales | `npx vitest run src/features/notes/editor/NoteEditor.test.tsx src/features/free-notes/FreeNotesPage.test.tsx` en client/ | Verde |
| Diario sin regresiones | Componente existente | `npx vitest run src/features/daily/editor/DailyEditor.test.tsx` en client/ | Verde |
| Tipos | Typecheck | `npx tsc -b` en client/ | Exit 0 |
| AC-07 de punta a punta: escribir en Libres con separador, enlace, H2, lista, casillas y código; recargar | E2E contra API real, porque cruza el documento del servidor de T-101 | `STARTER_E2E_PROJECT=starter-e2e-t103 bash scripts/e2e.sh --grep "notes editor:\|free-notes:" --project desktop` en la raíz | Verde, cleanup por label |
| Documentos | Gate diario | `node scripts/docs-check.mjs`, `git diff --check` y `bash scripts/verify.sh --policy origin/main` | Exit 0; anotar el perfil |

FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Checkpoint vigente

2026-11-29 · Frontera reviewer independiente en Codex (GPT-6, esfuerzo no expuesto), validación de la corrección excepcional del [PR #106](https://github.com/MatiasNicolasAcevedo/devnotes/pull/106). HEAD revisado `85717d032b3d62b630b56fedb9dfbc1fed5d1d35`, base `727f6ab4b01863b66ee657f4fd9ff3c682f7a227`. El HEAD es hijo directo de `a0dfa06751b0df4010b2131940f0bbf7d648758b` y solo modifica esta tarea y STATUS. La evidencia de implementación queda en `85717d0`.

«Copiar nota» leyó el título con la clave privada de referencia del dueño, espacio e ID al pulsar el botón. En las pruebas con una nota de un solo átomo, `writeText` recibió `@Referencia ficticia` al resolver el título y `[Referencia no disponible]` ante un 404. Para Ctrl+K, el E2E esperó tanto la selección del navegador como el botón Enlace habilitado por ProseMirror. Tras recargar esperó `@Referencia T-103` y verificó el botón de la vista previa. Conservó las aserciones, 30 s por caso, 10 s por aserción y cero reintentos. La transición del reviewer es documental. Su diff no cambia comportamiento, API, permisos, datos ni UI.

| Comando | Exit y evidencia |
|---|---|
| `gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefName,headRefOid,baseRefOid,statusCheckRollup`, `git ls-remote origin refs/heads/codex/t-103-unified-note-editor refs/heads/main` y `git show` del HEAD | `gh` salió 1 sin red y 0 con red autorizada. Git salió 0. PR OPEN, listo, base `main`, HEAD/base coincidentes y `verify-required` SUCCESS en `85717d0`. Consulta de conversaciones exit 0, cero hilos. |
| En `client/`: `npx vitest run --maxWorkers=1 src/features/notes/editor/NoteEditor.test.tsx src/features/free-notes/FreeNotesPage.test.tsx src/features/daily/editor/DailyEditor.test.tsx src/features/daily/editor/separator.test.ts` y `npx tsc -b` | 0 y 0. Pasaron 57 pruebas en cuatro archivos, incluidos los dos casos de portapapeles. |
| `STARTER_E2E_PROJECT=starter-e2e-t103-review-1129 bash scripts/e2e.sh --grep 'notes editor:\|free-notes:' --project desktop` | 0, 9/9. Pasaron Ctrl+K, recarga y vista previa en el caso de editor único, además de las regresiones de Libres. Informe saneado local en `.orchestrator/t103-review-1129-report/index.html`. Consulta Docker por label exacto exit 0: cero contenedores, redes y volúmenes. |
| `node scripts/docs-check.mjs`, `git diff --check`, `git diff --check 727f6ab4..HEAD` y `bash scripts/verify.sh --policy origin/main` | 0 en todos los comandos sobre el worktree aislado. Git Bash necesitó ejecución autorizada tras `0xC0000022` en el sandbox. Perfil informativo `policy=FULL`, `profile=APPLICATION`. |

Gate dirigido completo y ambos pendientes de la corrección excepcional verificados. T-103 pasa a `mergeable`. Queda confirmar `verify-required` verde sobre el commit documental de transición, publicar el veredicto ligado al HEAD/base vigentes, hacer squash ligado al HEAD aprobado y verificar `MERGED` mediante `gh pr view`. T-104 sigue pendiente hasta esa confirmación. FULL/STARTER: DIFERIDO POR EL DUEÑO.

## Correcciones significativas

| Fecha / SHA o pendiente de commit | Problema y causa comprobada | Corrección | Prueba y resultado |
|---|---|---|---|
| 2026-11-29 / `f3f94b2` | Dos fallos reproducidos en el checkout limpio de `origin/main`: el menú de cuenta quedaba fuera del proveedor del borrador y una prueba conservaba el antiguo tope de 60.000 puntos. | El proveedor incluye al menú y la prueba verifica 100.000 y 100.001 puntos según T-101. | `FreeNotesPage.test.tsx`, exit 0. |
| 2026-11-29 / `c305052` | En la regresión de títulos, el tooltip interactivo de Negrita interceptaba el clic sobre el texto seleccionado. | Tooltips informativos sin captura de puntero; se mantiene la descripción. | `free-notes: headings preserve selection, lists, code and reload` pasó en la repetición sobre `c305052`. |
| 2026-11-29 / `9b25d2d` | Enter descartaba la referencia al extraer el texto y admitía `constructor` por herencia del objeto de comandos. | Exigir un único nodo de texto sin marcas y consultar los cuatro comandos en un `Map`. | Dos rojos antes del arreglo y 55 pruebas verdes después, con los cuatro anchos. |
| 2026-11-29 / `b082522` | La segunda identidad reiniciaba OIDC/backend durante el plazo de la prueba. El vencimiento registrado en primera revisión ocurrió en readiness, antes de importar. | Configurar OIDC interactivo en el fixture y conservar las claves entre los dos inicios de sesión. | Listas bajó de 27,048 s a 7,414 s en el E2E de cierre. Las tres restauraciones conservaron plazos, reintentos y aserciones. |
| 2026-11-29 / `ebfe165` | En una corrida, la copia parcial de listas produjo «Preparar» sin una casilla HTML después de `Shift+End`. | Esperar el evento `selectionchange` para el texto seleccionado antes de `Control+c`. | E2E de cierre, exit 0. La selección parcial conservó la casilla marcada y el texto. |
| 2026-11-29 / `a0dfa06` | El serializador de Tiptap omitía el átomo `reference`. Con una nota de un solo átomo, «Copiar nota» escribía `''` y mostraba éxito. | Serializar la referencia con el título de su consulta privada o el reemplazo explícito. | Dos rojos antes del arreglo. Ambos casos verdes en el gate de 57 pruebas. |
| 2026-11-29 / `a0dfa06` | Tras `Shift+End`, ProseMirror actualiza la selección de forma asíncrona, como en Diario. Si Ctrl+K llega con la selección anterior vacía, el editor no abre el diálogo. El rastro aislado registró 29,826 s esperando URL. | Esperar la selección `ABC-1279` del navegador y el botón Enlace habilitado por la selección de ProseMirror antes de Ctrl+K. | Filtro desktop 9/9 con los plazos de 30 s por caso y 10 s por aserción, sin reintentos. |
| 2026-11-29 / `a0dfa06` | Tras recargar, `ReferenceView` pasa del nombre genérico al título cuando responde una consulta separada. La espera de la vista previa venció a los 10 s y el volcado al fallo ya mostraba el botón. La evidencia ubica el problema en la espera de la referencia tras recargar, aunque no acredita el instante en que el selector perdió el botón. | Esperar que se vea `@Referencia T-103` antes de la misma aserción del botón de vista previa. | Filtro desktop 9/9. Se verificaron tanto el título visible como la vista previa por su nombre accesible. |

## Prompts de salida

Al publicar la implementación o una corrección (para el reviewer):
```text
Frontera reviewer independiente de T-103 en MatiasNicolasAcevedo/devnotes, sesión nueva y distinta de la implementer. Leé AGENTS.md, client/AGENTS.md, docs/agents/reviewer.md, docs/specs/S-118-notes-tabs.md (Editor único), media/design/notes-tabs/README.md y docs/tasks/T-103-unified-note-editor.md. PRECONDICIÓN: gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,isDraft,headRefOid,baseRefOid,statusCheckRollup confirma OPEN, listo, HEAD <sha> y verify-required verde. ACCIÓN: compará la barra con la maqueta 01 (orden, íconos, tamaños de 32 y 44 px, tooltips, aria-pressed y atajos), comprobá la numeración en títulos, ítems y código, que Diario no cambió y que no se duplicaron extensiones. Repetí el componente y el E2E «notes editor:|free-notes:» desktop con un namespace propio. Si aprobás, squash ligado al HEAD revisado y confirmá MERGED con gh pr view <número> --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit. Máximo dos rondas. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: veredicto y prompt vigente.
```

Al aprobar y mergear (para la tarea siguiente):
```text
Frontera implementer de T-104 en MatiasNicolasAcevedo/devnotes, sesión nueva. Leé AGENTS.md, client/AGENTS.md, server/AGENTS.md, docs/STATUS.md, docs/agents/implementer.md, docs/specs/S-118-notes-tabs.md (Rutas, Barra superior, Pestañas, Estados comunes), media/design/notes-tabs/README.md y docs/tasks/T-104-notes-tabs-cutover.md. PRECONDICIÓN: gh pr view codex/t-103-unified-note-editor --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit confirma MERGED y git merge-base --is-ancestor <oid> origin/main sale 0. ACCIÓN: en codex/t-104-notes-tabs-cutover desde main, concilia T-103 como done y pasá T-104 a in_progress en el primer commit. Implementá el espacio de pestañas, las redirecciones, el autosave y Guardar versión, sin migrar datos del Diario. GATE: diario con E2E «notes tabs:» desktop y un caso mobile. FULL/STARTER: DIFERIDO POR EL DUEÑO. SALIDA: PR publicado y prompt del reviewer.
```

## Cierre y siguiente tarea

No está done hasta comprobar el MERGED. El implementer de T-104 la concilia.

## Conciliación

PR #106 MERGED el 2026-11-29T16:14:35Z, squash `64ceacf28139029db99387de04fd190b53080715`. Confirmado con `gh pr view 106 --repo MatiasNicolasAcevedo/devnotes --json state,mergedAt,mergeCommit` y contenido en `origin/main` (`git merge-base --is-ancestor`, exit 0).
